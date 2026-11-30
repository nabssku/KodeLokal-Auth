import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { user } from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-guard";
import { writeAuditLog } from "@/lib/sso-helpers";

const patchUserSchema = z.object({
  role: z.enum(["admin", "user"]).optional(),
  banned: z.boolean().optional(),
  banReason: z.string().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ userId: string }> },
) {
  const guard = await requireAdminSession(request);
  if (!guard.ok) return guard.response;

  const { userId } = await context.params;
  if (userId === guard.session.user.id) {
    return NextResponse.json(
      { error: "Tidak dapat mengubah status atau role admin milik Anda sendiri." },
      { status: 400 },
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = patchUserSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Data pembaruan pengguna tidak valid." },
      { status: 400 },
    );
  }

  await db
    .update(user)
    .set({
      ...(parsed.data.role !== undefined ? { role: parsed.data.role } : {}),
      ...(parsed.data.banned !== undefined ? { banned: parsed.data.banned } : {}),
      ...(parsed.data.banReason !== undefined
        ? { banReason: parsed.data.banReason }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(user.id, userId));

  await writeAuditLog({
    actorUserId: guard.session.user.id,
    action: "admin.user.updated",
    metadata: { targetUserId: userId, ...parsed.data },
    ipAddress: guard.reqHeaders.get("x-forwarded-for") ?? null,
  });

  return NextResponse.json({ ok: true });
}
