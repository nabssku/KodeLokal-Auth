import { and, eq } from "drizzle-orm";
import crypto from "node:crypto";
import { db } from "@/db";
import {
  appConfig,
  appUserProfile,
  appUserRole,
  auditLog,
  oauthClient,
} from "@/db/schema";
import {
  DEFAULT_APP_ROLES,
  getMissingRequiredFields,
  type ClientPublicConfig,
  type CustomFieldDefinition,
} from "./custom-fields";
import { normalizeAccentColor } from "./utils";

/**
 * Mengambil konfigurasi publik (branding, metode login, custom fields) untuk client_id.
 */
export async function getClientAppPublicConfig(
  clientId: string,
): Promise<ClientPublicConfig | null> {
  const rows = await db
    .select({
      client: oauthClient,
      config: appConfig,
    })
    .from(oauthClient)
    .leftJoin(appConfig, eq(appConfig.clientId, oauthClient.clientId))
    .where(eq(oauthClient.clientId, clientId))
    .limit(1);

  const row = rows[0];
  if (!row || row.client.disabled) return null;

  const customFields: CustomFieldDefinition[] = Array.isArray(
    row.config?.customFields,
  )
    ? [...row.config.customFields].sort((a, b) => a.order - b.order)
    : [];

  return {
    clientId: row.client.clientId,
    name: row.client.name || row.config?.slug || "Aplikasi KodeLokal",
    slug: row.config?.slug || row.client.clientId,
    tagline: row.config?.tagline ?? null,
    logoUrl: row.config?.logoUrl || row.client.icon || null,
    accentColor: normalizeAccentColor(row.config?.accentColor),
    allowSignUp: row.config?.allowSignUp ?? true,
    allowGoogleAuth: row.config?.allowGoogleAuth ?? true,
    allowEmailPassword: row.config?.allowEmailPassword ?? true,
    customFields,
    redirectUris: row.client.redirectUris ?? [],
    isPublicClient: row.client.tokenEndpointAuthMethod === "none",
  };
}

/**
 * Memastikan user memiliki entry role untuk aplikasi klien tertentu (fallback ke defaultRole).
 */
export async function ensureUserAppRole(
  userId: string,
  clientId: string,
): Promise<string> {
  const existing = await db
    .select()
    .from(appUserRole)
    .where(
      and(eq(appUserRole.userId, userId), eq(appUserRole.clientId, clientId)),
    )
    .limit(1);

  if (existing[0]) {
    return existing[0].role;
  }

  const configRows = await db
    .select({ defaultRole: appConfig.defaultRole })
    .from(appConfig)
    .where(eq(appConfig.clientId, clientId))
    .limit(1);

  const roleToAssign = configRows[0]?.defaultRole || "member";

  await db
    .insert(appUserRole)
    .values({
      id: crypto.randomUUID(),
      userId,
      clientId,
      role: roleToAssign,
    })
    .onConflictDoNothing({
      target: [appUserRole.userId, appUserRole.clientId],
    });

  return roleToAssign;
}

/**
 * Mengecek apakah seluruh field wajib untuk aplikasi klien sudah diisi user.
 */
export async function hasCompletedRequiredProfile(
  userId: string,
  clientId: string,
): Promise<boolean> {
  const configRows = await db
    .select({ customFields: appConfig.customFields })
    .from(appConfig)
    .where(eq(appConfig.clientId, clientId))
    .limit(1);

  const fields = configRows[0]?.customFields ?? [];
  const requiredFields = fields.filter((f) => f.required);
  if (requiredFields.length === 0) {
    return true;
  }

  const profileRows = await db
    .select({ data: appUserProfile.data })
    .from(appUserProfile)
    .where(
      and(
        eq(appUserProfile.userId, userId),
        eq(appUserProfile.clientId, clientId),
      ),
    )
    .limit(1);

  const missing = getMissingRequiredFields(fields, profileRows[0]?.data);
  return missing.length === 0;
}

/**
 * Pure helper untuk membentuk payload OIDC claims khusus aplikasi.
 */
export function buildAppClaimsPayload({
  appRole,
  defaultRole = "member",
  profileData,
  globalRole,
}: {
  appRole?: string | null;
  defaultRole?: string | null;
  profileData?: Record<string, string | number | boolean> | null;
  globalRole?: string | null;
}) {
  return {
    app_role: appRole || defaultRole || "member",
    app_profile: profileData ?? {},
    global_role: globalRole || "user",
  };
}

/**
 * Mengambil claims per aplikasi (app_role, app_profile, global_role) untuk OIDC token / UserInfo.
 */
export async function getUserAppClaims(
  userId: string,
  clientId: string | undefined,
  globalRole?: string | null,
) {
  if (!clientId) {
    return {
      global_role: globalRole || "user",
    };
  }

  const [configRow, roleRow, profileRow] = await Promise.all([
    db
      .select({
        defaultRole: appConfig.defaultRole,
        availableRoles: appConfig.availableRoles,
      })
      .from(appConfig)
      .where(eq(appConfig.clientId, clientId))
      .limit(1),
    db
      .select({ role: appUserRole.role })
      .from(appUserRole)
      .where(
        and(eq(appUserRole.userId, userId), eq(appUserRole.clientId, clientId)),
      )
      .limit(1),
    db
      .select({ data: appUserProfile.data })
      .from(appUserProfile)
      .where(
        and(
          eq(appUserProfile.userId, userId),
          eq(appUserProfile.clientId, clientId),
        ),
      )
      .limit(1),
  ]);

  const defaultRole =
    configRow[0]?.defaultRole || DEFAULT_APP_ROLES[1]?.key || "member";

  return buildAppClaimsPayload({
    appRole: roleRow[0]?.role,
    defaultRole,
    profileData: profileRow[0]?.data,
    globalRole,
  });
}

/**
 * Mencatat audit log aktivitas SSO & Admin.
 */
export async function writeAuditLog({
  actorUserId,
  clientId,
  action,
  metadata,
  ipAddress,
}: {
  actorUserId?: string | null;
  clientId?: string | null;
  action: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}) {
  try {
    await db.insert(auditLog).values({
      id: crypto.randomUUID(),
      actorUserId: actorUserId ?? null,
      clientId: clientId ?? null,
      action,
      metadata: metadata ?? {},
      ipAddress: ipAddress ?? null,
    });
  } catch (err) {
    console.error("[KodeLokal-Auth] Gagal menyimpan audit log:", err);
  }
}
