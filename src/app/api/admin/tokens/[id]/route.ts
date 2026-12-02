import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { adminApiToken } from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-guard";
import { writeAuditLog } from "@/lib/sso-helpers";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireAdminSession(request);
  if (!guard.ok) return guard.response;
  const { id } = await context.params;
  const [row] = await db
    .update(adminApiToken)
    .set({ revokedAt: new Date() })
    .where(and(eq(adminApiToken.id, id), isNull(adminApiToken.revokedAt)))
    .returning({ prefix: adminApiToken.prefix });
  if (!row) {
    return NextResponse.json({ error: "Token tidak ditemukan." }, { status: 404 });
  }
  await writeAuditLog({
    actorUserId: guard.session.user.id,
    action: "mcp.token.revoked",
    metadata: { via: "dashboard", tokenId: id, tokenPrefix: row.prefix },
    ipAddress: guard.reqHeaders.get("x-forwarded-for") ?? null,
  });
  return NextResponse.json({ ok: true });
}
