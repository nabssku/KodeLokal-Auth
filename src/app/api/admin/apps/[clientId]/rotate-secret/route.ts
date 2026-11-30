import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { oauthClient } from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-guard";
import { writeAuditLog } from "@/lib/sso-helpers";

export async function POST(
  request: Request,
  context: { params: Promise<{ clientId: string }> },
) {
  const guard = await requireAdminSession(request);
  if (!guard.ok) return guard.response;

  const { clientId } = await context.params;
  const rows = await db
    .select()
    .from(oauthClient)
    .where(eq(oauthClient.clientId, clientId))
    .limit(1);

  const client = rows[0];
  if (!client) {
    return NextResponse.json(
      { error: "Aplikasi klien tidak ditemukan." },
      { status: 404 },
    );
  }

  if (client.tokenEndpointAuthMethod === "none") {
    return NextResponse.json(
      { error: "Public client (PKCE) tidak memiliki client secret." },
      { status: 400 },
    );
  }

  // Sesuai dengan defaultHasher di @better-auth/oauth-provider (SHA-256 base64url)
  const rawSecret = crypto.randomBytes(32).toString("base64url");
  const hashedSecret = crypto
    .createHash("sha256")
    .update(rawSecret)
    .digest("base64url");

  await db
    .update(oauthClient)
    .set({
      clientSecret: hashedSecret,
      updatedAt: new Date(),
    })
    .where(eq(oauthClient.clientId, clientId));

  await writeAuditLog({
    actorUserId: guard.session.user.id,
    clientId,
    action: "admin.app.secret_rotated",
    ipAddress: guard.reqHeaders.get("x-forwarded-for") ?? null,
  });

  return NextResponse.json({ clientSecret: rawSecret });
}
