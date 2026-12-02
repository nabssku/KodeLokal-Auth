import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { adminApiToken } from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-guard";
import { generateToken, MAX_TTL_DAYS, SCOPES } from "@/lib/mcp-auth";
import { writeAuditLog } from "@/lib/sso-helpers";

const createSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(80),
  days: z.number().int().min(1).max(MAX_TTL_DAYS).default(30),
  scopes: z.array(z.enum(SCOPES)).min(1, "Pilih minimal satu scope"),
});

export async function GET() {
  const guard = await requireAdminSession();
  if (!guard.ok) return guard.response;
  const rows = await db
    .select({
      id: adminApiToken.id,
      name: adminApiToken.name,
      prefix: adminApiToken.prefix,
      scopes: adminApiToken.scopes,
      expiresAt: adminApiToken.expiresAt,
      revokedAt: adminApiToken.revokedAt,
      lastUsedAt: adminApiToken.lastUsedAt,
      createdAt: adminApiToken.createdAt,
    })
    .from(adminApiToken)
    .orderBy(desc(adminApiToken.createdAt));
  return NextResponse.json({ tokens: rows });
}

export async function POST(request: Request) {
  const guard = await requireAdminSession(request);
  if (!guard.ok) return guard.response;
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
      { status: 400 },
    );
  }
  const { name, days, scopes } = parsed.data;
  const { token, hash, prefix } = generateToken();
  const id = crypto.randomUUID();
  await db.insert(adminApiToken).values({
    id,
    name,
    tokenHash: hash,
    prefix,
    scopes,
    createdBy: guard.session.user.id,
    expiresAt: new Date(Date.now() + days * 86_400_000),
  });
  await writeAuditLog({
    actorUserId: guard.session.user.id,
    action: "mcp.token.created",
    metadata: { via: "dashboard", tokenId: id, tokenPrefix: prefix, scopes },
    ipAddress: guard.reqHeaders.get("x-forwarded-for") ?? null,
  });
  return NextResponse.json({ id, token, prefix }, { status: 201 });
}
