import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  appConfig,
  appUserProfile,
  appUserRole,
  oauthClient,
  oauthConsent,
} from "@/db/schema";
import {
  formatAdminErrorResponse,
  requireAdminSession,
} from "@/lib/admin-guard";
import { auth } from "@/lib/auth";
import {
  appRoleDefinitionSchema,
  customFieldDefinitionSchema,
  DEFAULT_APP_ROLES,
} from "@/lib/custom-fields";
import { writeAuditLog } from "@/lib/sso-helpers";
import { normalizeAccentColor } from "@/lib/utils";

const patchAppSchema = z.object({
  name: z.string().trim().min(2).optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .regex(/^[a-z0-9-]+$/, "Slug hanya boleh huruf kecil, angka, dan tanda -")
    .optional(),
  tagline: z.string().trim().nullable().optional(),
  logoUrl: z.string().trim().nullable().optional(),
  accentColor: z.string().trim().optional(),
  redirectUris: z
    .array(z.string().url("Redirect URI harus valid"))
    .min(1)
    .optional(),
  postLogoutRedirectUris: z.array(z.string().url()).optional(),
  skipConsent: z.boolean().optional(),
  disabled: z.boolean().optional(),
  allowSignUp: z.boolean().optional(),
  allowGoogleAuth: z.boolean().optional(),
  allowEmailPassword: z.boolean().optional(),
  defaultRole: z.string().trim().min(1).optional(),
  availableRoles: z.array(appRoleDefinitionSchema).min(1).optional(),
  customFields: z.array(customFieldDefinitionSchema).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ clientId: string }> },
) {
  const guard = await requireAdminSession();
  if (!guard.ok) return guard.response;

  const { clientId } = await context.params;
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
  if (!row) {
    return NextResponse.json(
      { error: "Aplikasi klien tidak ditemukan." },
      { status: 404 },
    );
  }

  const [roleStats, profileStats, consentStats] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(appUserRole)
      .where(eq(appUserRole.clientId, clientId)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(appUserProfile)
      .where(eq(appUserProfile.clientId, clientId)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(oauthConsent)
      .where(eq(oauthConsent.clientId, clientId)),
  ]);

  return NextResponse.json({
    app: {
      clientId: row.client.clientId,
      name: row.client.name || row.config?.slug || row.client.clientId,
      slug: row.config?.slug || row.client.clientId,
      tagline: row.config?.tagline ?? null,
      logoUrl: row.config?.logoUrl || row.client.icon || null,
      accentColor: normalizeAccentColor(row.config?.accentColor),
      redirectUris: row.client.redirectUris,
      postLogoutRedirectUris: row.client.postLogoutRedirectUris ?? [],
      skipConsent: Boolean(row.client.skipConsent),
      disabled: Boolean(row.client.disabled),
      isPublicClient: row.client.tokenEndpointAuthMethod === "none",
      allowSignUp: row.config?.allowSignUp ?? true,
      allowGoogleAuth: row.config?.allowGoogleAuth ?? true,
      allowEmailPassword: row.config?.allowEmailPassword ?? true,
      defaultRole: row.config?.defaultRole ?? "member",
      availableRoles: row.config?.availableRoles ?? DEFAULT_APP_ROLES,
      customFields: row.config?.customFields ?? [],
      stats: {
        users: roleStats[0]?.count ?? 0,
        profiles: profileStats[0]?.count ?? 0,
        consents: consentStats[0]?.count ?? 0,
      },
      createdAt: row.client.createdAt,
    },
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ clientId: string }> },
) {
  const guard = await requireAdminSession(request);
  if (!guard.ok) return guard.response;

  const { clientId } = await context.params;
  const json = await request.json().catch(() => null);
  const parsed = patchAppSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Data pembaruan tidak valid." },
      { status: 400 },
    );
  }

  const body = parsed.data;
  const existing = await db
    .select({ client: oauthClient, config: appConfig })
    .from(oauthClient)
    .leftJoin(appConfig, eq(appConfig.clientId, oauthClient.clientId))
    .where(eq(oauthClient.clientId, clientId))
    .limit(1);

  if (!existing[0]) {
    return NextResponse.json(
      { error: "Aplikasi tidak ditemukan." },
      { status: 404 },
    );
  }

  // Validasi defaultRole ada di availableRoles
  if (body.availableRoles && body.defaultRole) {
    const keys = new Set(body.availableRoles.map((r) => r.key));
    if (!keys.has(body.defaultRole)) {
      return NextResponse.json(
        { error: "Default role harus merupakan salah satu dari daftar role." },
        { status: 400 },
      );
    }
  }

  try {
    type OAuthClientUpdate = NonNullable<
      Parameters<typeof auth.api.adminUpdateOAuthClient>[0]
    >["body"]["update"];

    // Hanya sertakan key yang benar-benar diperbarui agar nilai undefined tidak
    // menimpa properti eksisting (seperti redirect_uris) saat Better Auth melakukan spread.
    const oauthUpdate: OAuthClientUpdate = {};
    if (body.name !== undefined) {
      oauthUpdate.client_name = body.name;
    }
    if (typeof body.logoUrl === "string" && body.logoUrl.length > 0) {
      oauthUpdate.logo_uri = body.logoUrl;
    }
    if (body.redirectUris !== undefined) {
      oauthUpdate.redirect_uris = body.redirectUris;
    }
    if (
      body.postLogoutRedirectUris !== undefined &&
      body.postLogoutRedirectUris.length > 0
    ) {
      oauthUpdate.post_logout_redirect_uris = body.postLogoutRedirectUris;
    }
    if (body.skipConsent !== undefined) {
      oauthUpdate.skip_consent = body.skipConsent;
    }
    if (body.disabled !== undefined) {
      oauthUpdate.disabled = body.disabled;
    }

    if (Object.keys(oauthUpdate).length > 0) {
      await auth.api.adminUpdateOAuthClient({
        headers: guard.reqHeaders,
        body: {
          client_id: clientId,
          update: oauthUpdate,
        },
      });
    }

    // Better Auth adminUpdateOAuthClient mensyaratkan minimal 1 item untuk post_logout_redirect_uris
    // dan hanya menerima string opsional untuk logo_uri, sehingga penghapusan ditangani langsung.
    const directClientPatch: Partial<typeof oauthClient.$inferInsert> = {};
    if (
      (body.logoUrl === null || body.logoUrl === "") &&
      existing[0].client.icon !== null
    ) {
      directClientPatch.icon = null;
    }
    if (
      body.postLogoutRedirectUris !== undefined &&
      body.postLogoutRedirectUris.length === 0 &&
      (existing[0].client.postLogoutRedirectUris?.length ?? 0) > 0
    ) {
      directClientPatch.postLogoutRedirectUris = [];
    }
    const existingMeta = existing[0].client.metadata as
      | Record<string, unknown>
      | null
      | undefined;
    if (!existingMeta?.appClientId) {
      directClientPatch.metadata = {
        ...(existingMeta ?? {}),
        appClientId: clientId,
      };
    }

    if (Object.keys(directClientPatch).length > 0) {
      await db
        .update(oauthClient)
        .set({ ...directClientPatch, updatedAt: new Date() })
        .where(eq(oauthClient.clientId, clientId));
    }

    const configUpdate = {
      slug: body.slug ?? existing[0].config?.slug ?? clientId,
      tagline:
        body.tagline !== undefined
          ? body.tagline
          : (existing[0].config?.tagline ?? null),
      logoUrl:
        body.logoUrl !== undefined
          ? body.logoUrl
          : (existing[0].config?.logoUrl ?? null),
      accentColor: body.accentColor
        ? normalizeAccentColor(body.accentColor)
        : (existing[0].config?.accentColor ?? "#5BA8DC"),
      allowSignUp:
        body.allowSignUp ?? existing[0].config?.allowSignUp ?? true,
      allowGoogleAuth:
        body.allowGoogleAuth ?? existing[0].config?.allowGoogleAuth ?? true,
      allowEmailPassword:
        body.allowEmailPassword ??
        existing[0].config?.allowEmailPassword ??
        true,
      defaultRole:
        body.defaultRole ?? existing[0].config?.defaultRole ?? "member",
      availableRoles:
        body.availableRoles ??
        existing[0].config?.availableRoles ??
        DEFAULT_APP_ROLES,
      customFields:
        body.customFields ?? existing[0].config?.customFields ?? [],
      updatedAt: new Date(),
    };

    if (existing[0].config) {
      await db
        .update(appConfig)
        .set(configUpdate)
        .where(eq(appConfig.clientId, clientId));
    } else {
      await db.insert(appConfig).values({
        clientId,
        ...configUpdate,
      });
    }

    await writeAuditLog({
      actorUserId: guard.session.user.id,
      clientId,
      action: body.customFields
        ? "admin.app.form_updated"
        : "admin.app.updated",
      metadata: { updatedKeys: Object.keys(body) },
      ipAddress: guard.reqHeaders.get("x-forwarded-for") ?? null,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return formatAdminErrorResponse(err, "Gagal memperbarui aplikasi.");
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ clientId: string }> },
) {
  const guard = await requireAdminSession(request);
  if (!guard.ok) return guard.response;

  const { clientId } = await context.params;
  await db.delete(oauthClient).where(eq(oauthClient.clientId, clientId));

  await writeAuditLog({
    actorUserId: guard.session.user.id,
    clientId,
    action: "admin.app.deleted",
    ipAddress: guard.reqHeaders.get("x-forwarded-for") ?? null,
  });

  return NextResponse.json({ ok: true });
}
