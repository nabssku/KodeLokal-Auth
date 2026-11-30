import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { auditLog, oauthClient, user } from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-guard";

export async function GET() {
  const guard = await requireAdminSession();
  if (!guard.ok) return guard.response;

  const logs = await db
    .select({
      id: auditLog.id,
      action: auditLog.action,
      clientId: auditLog.clientId,
      metadata: auditLog.metadata,
      ipAddress: auditLog.ipAddress,
      createdAt: auditLog.createdAt,
      actorEmail: user.email,
      actorName: user.name,
      appName: oauthClient.name,
    })
    .from(auditLog)
    .leftJoin(user, eq(user.id, auditLog.actorUserId))
    .leftJoin(oauthClient, eq(oauthClient.clientId, auditLog.clientId))
    .orderBy(desc(auditLog.createdAt))
    .limit(100);

  return NextResponse.json({ logs });
}
