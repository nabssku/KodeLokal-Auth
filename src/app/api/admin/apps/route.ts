import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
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
import { DEFAULT_APP_ROLES, sanitizeFieldKey } from "@/lib/custom-fields";
import { writeAuditLog } from "@/lib/sso-helpers";
import { normalizeAccentColor } from "@/lib/utils";

const createAppSchema = z.object({
  name: z.string().trim().min(2, "Nama aplikasi minimal 2 karakter"),
  slug: z.string().trim().min(2, "Slug minimal 2 karakter").optional(),
  tagline: z.string().trim().optional(),
  logoUrl: z.string().trim().optional(),
  accentColor: z.string().trim().optional(),
  redirectUris: z
    .array(z.string().url("Setiap Redirect URI harus berupa URL yang valid"))
    .min(1, "Minimal satu Redirect URI wajib diisi"),
  postLogoutRedirectUris: z.array(z.string().url()).optional(),
  isPublicClient: z.boolean().default(false),
  skipConsent: z.boolean().default(false),
});

export async function GET() {
  const guard = await requireAdminSession();
  if (!guard.ok) return guard.response;

  const [clients, userCounts, consentCounts] = await Promise.all([
    db
      .select({
        client: oauthClient,
        config: appConfig,
      })
      .from(oauthClient)
      .leftJoin(appConfig, eq(appConfig.clientId, oauthClient.clientId))
      .orderBy(desc(oauthClient.createdAt)),
    db
      .select({
        clientId: appUserRole.clientId,
        count: sql<number>`count(*)::int`,
      })
      .from(appUserRole)
      .groupBy(appUserRole.clientId),
    db
      .select({
        clientId: oauthConsent.clientId,
        count: sql<number>`count(*)::int`,
      })
      .from(oauthConsent)
      .groupBy(oauthConsent.clientId),
  ]);

  const userCountMap = new Map(userCounts.map((r) => [r.clientId, r.count]));
  const consentCountMap = new Map(
    consentCounts.map((r) => [r.clientId, r.count]),
  );

  const result = clients.map(({ client, config }) => ({
    clientId: client.clientId,
    name: client.name || config?.slug || client.clientId,
    slug: config?.slug || client.clientId,
    tagline: config?.tagline ?? null,
    logoUrl: config?.logoUrl || client.icon || null,
    accentColor: normalizeAccentColor(config?.accentColor),
    redirectUris: client.redirectUris,
    postLogoutRedirectUris: client.postLogoutRedirectUris ?? [],
    skipConsent: Boolean(client.skipConsent),
    disabled: Boolean(client.disabled),
    isPublicClient: client.tokenEndpointAuthMethod === "none",
    allowSignUp: config?.allowSignUp ?? true,
    allowGoogleAuth: config?.allowGoogleAuth ?? true,
    allowEmailPassword: config?.allowEmailPassword ?? true,
    defaultRole: config?.defaultRole ?? "member",
    availableRoles: config?.availableRoles ?? DEFAULT_APP_ROLES,
    customFields: config?.customFields ?? [],
    userCount: userCountMap.get(client.clientId) ?? 0,
    consentCount: consentCountMap.get(client.clientId) ?? 0,
    createdAt: client.createdAt,
  }));

  return NextResponse.json({ apps: result });
}

export async function POST(request: Request) {
  const guard = await requireAdminSession(request);
  if (!guard.ok) return guard.response;

  const json = await request.json().catch(() => null);
  const parsed = createAppSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Data aplikasi tidak valid.",
      },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const baseSlug = sanitizeFieldKey(input.slug || input.name).replace(
    /_/g,
    "-",
  );
  const uniqueSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
  const accentColor = normalizeAccentColor(input.accentColor);

  try {
    const created = await auth.api.adminCreateOAuthClient({
      headers: guard.reqHeaders,
      body: {
        client_name: input.name,
        logo_uri: input.logoUrl || undefined,
        redirect_uris: input.redirectUris,
        post_logout_redirect_uris: input.postLogoutRedirectUris?.length
          ? input.postLogoutRedirectUris
          : undefined,
        token_endpoint_auth_method: input.isPublicClient
          ? "none"
          : "client_secret_basic",
        application_type: "web",
        skip_consent: input.skipConsent,
        enable_end_session: true,
        require_pkce: true,
        scope: "openid profile email offline_access",
      },
    });

    // Simpan appClientId ke metadata agar OIDC claims resolvers mengetahui clientId
    await db
      .update(oauthClient)
      .set({
        metadata: { appClientId: created.client_id },
      })
      .where(eq(oauthClient.clientId, created.client_id));

    // Pastikan slug tidak bentrok
    const existingSlug = await db
      .select({ clientId: appConfig.clientId })
      .from(appConfig)
      .where(eq(appConfig.slug, baseSlug))
      .limit(1);

    await db.insert(appConfig).values({
      clientId: created.client_id,
      slug: existingSlug[0] ? uniqueSlug : baseSlug,
      tagline: input.tagline || null,
      logoUrl: input.logoUrl || null,
      accentColor,
      allowSignUp: true,
      allowGoogleAuth: true,
      allowEmailPassword: true,
      defaultRole: "member",
      availableRoles: DEFAULT_APP_ROLES,
      customFields: [],
    });

    await writeAuditLog({
      actorUserId: guard.session.user.id,
      clientId: created.client_id,
      action: "admin.app.created",
      metadata: {
        name: input.name,
        isPublicClient: input.isPublicClient,
      },
      ipAddress: guard.reqHeaders.get("x-forwarded-for") ?? null,
    });

    // Pastikan tabel profil kosong tidak menempel jika ada sisa
    void appUserProfile;

    return NextResponse.json(
      {
        clientId: created.client_id,
        clientSecret: created.client_secret ?? null,
        isPublicClient: input.isPublicClient,
      },
      { status: 201 },
    );
  } catch (err) {
    return formatAdminErrorResponse(err, "Gagal membuat aplikasi klien.");
  }
}
