import crypto from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  appConfig,
  appUserProfile,
  appUserRole,
  auditLog,
  oauthClient,
  oauthConsent,
} from "@/db/schema";
import { DEFAULT_APP_ROLES, sanitizeFieldKey } from "@/lib/custom-fields";
import { normalizeAccentColor } from "@/lib/utils";

export type ServiceErrorCode = "not_found" | "invalid_input";
export class ServiceError extends Error {
  constructor(
    public code: ServiceErrorCode,
    message: string,
  ) {
    super(message);
  }
}

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** https wajib, kecuali http ke loopback. Melempar ServiceError kalau salah. */
export function validateRedirectUri(raw: string) {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new ServiceError("invalid_input", `Redirect URI bukan URL valid: ${raw}`);
  }
  const ok =
    u.protocol === "https:" ||
    (u.protocol === "http:" && LOOPBACK.has(u.hostname));
  if (!ok) {
    throw new ServiceError(
      "invalid_input",
      `Redirect URI harus https, atau http hanya untuk localhost/127.0.0.1: ${raw}`,
    );
  }
  if (u.hash) {
    throw new ServiceError("invalid_input", `Redirect URI tidak boleh memuat fragment: ${raw}`);
  }
}

export function validateRedirectUris(uris: string[], required = true) {
  if (required && uris.length === 0) {
    throw new ServiceError("invalid_input", "Minimal satu Redirect URI wajib diisi.");
  }
  uris.forEach(validateRedirectUri);
}

function hashSecret(raw: string) {
  return crypto.createHash("sha256").update(raw).digest("base64url");
}

type ClientRow = typeof oauthClient.$inferSelect;
type ConfigRow = typeof appConfig.$inferSelect | null;

/** Bentuk publik app. Tidak pernah memuat clientSecret. */
export function toPublicApp(client: ClientRow, config: ConfigRow) {
  return {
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
    createdAt: client.createdAt?.toISOString() ?? null,
  };
}

async function load(clientId: string) {
  const [row] = await db
    .select({ client: oauthClient, config: appConfig })
    .from(oauthClient)
    .leftJoin(appConfig, eq(appConfig.clientId, oauthClient.clientId))
    .where(eq(oauthClient.clientId, clientId))
    .limit(1);
  if (!row) throw new ServiceError("not_found", "Aplikasi tidak ditemukan.");
  return row;
}

const countFor = async (
  table: typeof appUserRole | typeof appUserProfile | typeof oauthConsent,
  clientId: string,
) => {
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(table)
    .where(eq(table.clientId, clientId));
  return r?.n ?? 0;
};

export async function listApps() {
  const rows = await db
    .select({ client: oauthClient, config: appConfig })
    .from(oauthClient)
    .leftJoin(appConfig, eq(appConfig.clientId, oauthClient.clientId))
    .orderBy(desc(oauthClient.createdAt));
  const counts = await db
    .select({ clientId: appUserRole.clientId, n: sql<number>`count(*)::int` })
    .from(appUserRole)
    .groupBy(appUserRole.clientId);
  const m = new Map(counts.map((c) => [c.clientId, c.n]));
  return rows.map(({ client, config }) => ({
    ...toPublicApp(client, config),
    userCount: m.get(client.clientId) ?? 0,
  }));
}

export async function getApp(clientId: string) {
  const { client, config } = await load(clientId);
  const [users, profiles, consents] = await Promise.all([
    countFor(appUserRole, clientId),
    countFor(appUserProfile, clientId),
    countFor(oauthConsent, clientId),
  ]);
  return { ...toPublicApp(client, config), stats: { users, profiles, consents } };
}

export async function createApp(
  actorUserId: string,
  input: {
    name: string;
    slug?: string;
    redirectUris: string[];
    postLogoutRedirectUris?: string[];
    isPublicClient?: boolean;
    skipConsent?: boolean;
  },
) {
  validateRedirectUris(input.redirectUris);
  validateRedirectUris(input.postLogoutRedirectUris ?? [], false);
  const isPublic = Boolean(input.isPublicClient);
  const clientId = crypto.randomBytes(24).toString("base64url");
  const rawSecret = isPublic ? null : crypto.randomBytes(32).toString("base64url");
  const baseSlug = sanitizeFieldKey(input.slug || input.name).replace(/_/g, "-");
  const [clash] = await db
    .select({ c: appConfig.clientId })
    .from(appConfig)
    .where(eq(appConfig.slug, baseSlug))
    .limit(1);
  const slug = clash ? `${baseSlug}-${crypto.randomBytes(2).toString("hex")}` : baseSlug;
  const now = new Date();

  await db.insert(oauthClient).values({
    id: crypto.randomBytes(24).toString("base64url"),
    clientId,
    clientSecret: rawSecret ? hashSecret(rawSecret) : null,
    disabled: false,
    skipConsent: Boolean(input.skipConsent),
    enableEndSession: true,
    scopes: ["openid", "profile", "email", "offline_access"],
    clientCredentialsScopes: [],
    userId: actorUserId,
    createdAt: now,
    updatedAt: now,
    name: input.name,
    redirectUris: input.redirectUris,
    postLogoutRedirectUris: input.postLogoutRedirectUris?.length
      ? input.postLogoutRedirectUris
      : null,
    tokenEndpointAuthMethod: isPublic ? "none" : "client_secret_basic",
    applicationType: "web",
    grantTypes: ["authorization_code"],
    responseTypes: ["code"],
    requirePKCE: true,
    dpopBoundAccessTokens: false,
    metadata: { appClientId: clientId },
  });
  await db.insert(appConfig).values({
    clientId,
    slug,
    accentColor: normalizeAccentColor(undefined),
    allowSignUp: true,
    allowGoogleAuth: true,
    allowEmailPassword: true,
    defaultRole: "member",
    availableRoles: DEFAULT_APP_ROLES,
    customFields: [],
  });
  return { clientId, slug, isPublicClient: isPublic, clientSecret: rawSecret };
}

export async function updateApp(
  clientId: string,
  input: {
    name?: string;
    tagline?: string | null;
    logoUrl?: string | null;
    accentColor?: string;
    postLogoutRedirectUris?: string[];
  },
) {
  const { config } = await load(clientId);
  validateRedirectUris(input.postLogoutRedirectUris ?? [], false);
  const clientPatch: Partial<typeof oauthClient.$inferInsert> = {};
  if (input.name !== undefined) clientPatch.name = input.name;
  if (input.logoUrl !== undefined) clientPatch.icon = input.logoUrl || null;
  if (input.postLogoutRedirectUris !== undefined) {
    clientPatch.postLogoutRedirectUris = input.postLogoutRedirectUris.length
      ? input.postLogoutRedirectUris
      : null;
  }
  const cfgPatch: Partial<typeof appConfig.$inferInsert> = {};
  if (input.tagline !== undefined) cfgPatch.tagline = input.tagline || null;
  if (input.logoUrl !== undefined) cfgPatch.logoUrl = input.logoUrl || null;
  if (input.accentColor !== undefined)
    cfgPatch.accentColor = normalizeAccentColor(input.accentColor);
  if (Object.keys(clientPatch).length) {
    await db
      .update(oauthClient)
      .set({ ...clientPatch, updatedAt: new Date() })
      .where(eq(oauthClient.clientId, clientId));
  }
  if (Object.keys(cfgPatch).length && config) {
    await db.update(appConfig).set(cfgPatch).where(eq(appConfig.clientId, clientId));
  }
  return Object.keys(input);
}

export async function setAppDisabled(clientId: string, disabled: boolean) {
  await load(clientId);
  await db
    .update(oauthClient)
    .set({ disabled, updatedAt: new Date() })
    .where(eq(oauthClient.clientId, clientId));
}

export async function updateRedirectUris(clientId: string, uris: string[]) {
  await load(clientId);
  validateRedirectUris(uris);
  await db
    .update(oauthClient)
    .set({ redirectUris: uris, updatedAt: new Date() })
    .where(eq(oauthClient.clientId, clientId));
}

export async function rotateClientSecret(clientId: string) {
  const { client } = await load(clientId);
  if (client.tokenEndpointAuthMethod === "none") {
    throw new ServiceError("invalid_input", "Public client tidak punya client secret.");
  }
  const raw = crypto.randomBytes(32).toString("base64url");
  await db
    .update(oauthClient)
    .set({ clientSecret: hashSecret(raw), updatedAt: new Date() })
    .where(eq(oauthClient.clientId, clientId));
  return raw;
}

export async function deleteApp(clientId: string, confirmClientId: string) {
  if (clientId !== confirmClientId) {
    throw new ServiceError("invalid_input", "confirmClientId harus sama dengan clientId.");
  }
  await load(clientId);
  await db.delete(oauthClient).where(eq(oauthClient.clientId, clientId));
}

export async function listAuditLogs(filter: { clientId?: string; action?: string }) {
  const conds = [];
  if (filter.clientId) conds.push(eq(auditLog.clientId, filter.clientId));
  if (filter.action) conds.push(eq(auditLog.action, filter.action));
  const rows = await db
    .select()
    .from(auditLog)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(auditLog.createdAt))
    .limit(50);
  return rows.map((r) => ({
    id: r.id,
    action: r.action,
    clientId: r.clientId,
    actorUserId: r.actorUserId,
    metadata: r.metadata,
    ipAddress: r.ipAddress,
    createdAt: r.createdAt.toISOString(),
  }));
}
