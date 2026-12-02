import crypto from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { adminApiToken } from "@/db/schema";

export const TOKEN_PREFIX = "klmcp_";
export const SCOPES = ["apps:read", "apps:write", "apps:destructive"] as const;
export type McpScope = (typeof SCOPES)[number];
export const MAX_TTL_DAYS = 90;
export const DEFAULT_TTL_DAYS = 30;

export function generateToken() {
  const token = TOKEN_PREFIX + crypto.randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token), prefix: token.slice(0, 14) };
}

export function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("base64url");
}

export function safeEqual(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

type TokenRow = {
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
};

/** Murni, tanpa DB: true kalau token boleh dipakai. */
export function isTokenUsable(
  row: TokenRow | undefined,
  presentedHash: string,
  now = new Date(),
) {
  if (!row) return false;
  if (!safeEqual(row.tokenHash, presentedHash)) return false;
  if (row.revokedAt) return false;
  return row.expiresAt.getTime() > now.getTime();
}

export function hasScope(scopes: readonly string[], needed: McpScope) {
  return scopes.includes(needed);
}

export function parseBearer(header: string | null) {
  const m = header?.match(/^Bearer\s+(klmcp_[A-Za-z0-9_-]{20,})$/);
  return m ? m[1] : null;
}

/** Hitung hit per jendela 60 detik di tabel rate_limit. Return true kalau masih boleh. */
export async function rateAllow(key: string, max: number) {
  const now = Date.now();
  const res = await db.execute(sql`
    INSERT INTO rate_limit (id, key, count, last_request)
    VALUES (${crypto.randomUUID()}, ${key}, 1, ${now})
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limit.last_request < ${now - 60000} THEN 1 ELSE rate_limit.count + 1 END,
      last_request = CASE WHEN rate_limit.last_request < ${now - 60000} THEN ${now} ELSE rate_limit.last_request END
    RETURNING count`);
  const count = Number((res.rows[0] as { count: number }).count);
  return count <= max;
}

export type McpAuthResult =
  | {
      ok: true;
      tokenId: string;
      tokenPrefix: string;
      scopes: string[];
      actorUserId: string;
    }
  | { ok: false; status: 401 | 429 };

export async function authenticateMcp(
  request: Request,
  ip: string,
): Promise<McpAuthResult> {
  const token = parseBearer(request.headers.get("authorization"));
  if (!token) {
    if (!(await rateAllow(`mcp:ip:${ip}`, 20))) return { ok: false, status: 429 };
    return { ok: false, status: 401 };
  }
  const hash = hashToken(token);
  const [row] = await db
    .select()
    .from(adminApiToken)
    .where(eq(adminApiToken.tokenHash, hash))
    .limit(1);
  if (!isTokenUsable(row, hash)) {
    if (!(await rateAllow(`mcp:ip:${ip}`, 20))) return { ok: false, status: 429 };
    return { ok: false, status: 401 };
  }
  if (!(await rateAllow(`mcp:token:${row.id}`, 60))) {
    return { ok: false, status: 429 };
  }
  await db
    .update(adminApiToken)
    .set({ lastUsedAt: new Date() })
    .where(eq(adminApiToken.id, row.id));
  return {
    ok: true,
    tokenId: row.id,
    tokenPrefix: row.prefix,
    scopes: row.scopes,
    actorUserId: row.createdBy,
  };
}
