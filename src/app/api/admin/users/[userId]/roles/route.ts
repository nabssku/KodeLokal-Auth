import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { appConfig, appUserRole } from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-guard";
import { DEFAULT_APP_ROLES } from "@/lib/custom-fields";
import { writeAuditLog } from "@/lib/sso-helpers";

const assignRoleSchema = z.object({
  clientId: z.string().min(1),
  role: z.string().min(1),
});

export async function PUT(
  request: Request,
  context: { params: Promise<{ userId: string }> },
) {
  const guard = await requireAdminSession(request);
  if (!guard.ok) return guard.response;

  const { userId } = await context.params;
  const json = await request.json().catch(() => null);
  const parsed = assignRoleSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Data role aplikasi tidak valid." },
      { status: 400 },
    );
  }

  const { clientId, role } = parsed.data;

  const configRows = await db
    .select({ availableRoles: appConfig.availableRoles })
    .from(appConfig)
    .where(eq(appConfig.clientId, clientId))
    .limit(1);

  const allowedRoles = configRows[0]?.availableRoles ?? DEFAULT_APP_ROLES;
  if (!allowedRoles.some((r) => r.key === role)) {
    return NextResponse.json(
      { error: `Role "${role}" tidak terdaftar pada aplikasi ini.` },
      { status: 400 },
    );
  }

  const existing = await db
    .select()
    .from(appUserRole)
    .where(
      and(eq(appUserRole.userId, userId), eq(appUserRole.clientId, clientId)),
    )
    .limit(1);

  if (existing[0]) {
    await db
      .update(appUserRole)
      .set({
        role,
        assignedBy: guard.session.user.id,
        updatedAt: new Date(),
      })
      .where(eq(appUserRole.id, existing[0].id));
  } else {
    await db.insert(appUserRole).values({
      id: crypto.randomUUID(),
      userId,
      clientId,
      role,
      assignedBy: guard.session.user.id,
    });
  }

  await writeAuditLog({
    actorUserId: guard.session.user.id,
    clientId,
    action: "admin.user_role.assigned",
    metadata: { targetUserId: userId, role },
    ipAddress: guard.reqHeaders.get("x-forwarded-for") ?? null,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ userId: string }> },
) {
  const guard = await requireAdminSession(request);
  if (!guard.ok) return guard.response;

  const { userId } = await context.params;
  const url = new URL(request.url);
  const clientId = url.searchParams.get("client_id");
  if (!clientId) {
    return NextResponse.json(
      { error: "Parameter client_id wajib ada." },
      { status: 400 },
    );
  }

  await db
    .delete(appUserRole)
    .where(
      and(eq(appUserRole.userId, userId), eq(appUserRole.clientId, clientId)),
    );

  await writeAuditLog({
    actorUserId: guard.session.user.id,
    clientId,
    action: "admin.user_role.removed",
    metadata: { targetUserId: userId },
    ipAddress: guard.reqHeaders.get("x-forwarded-for") ?? null,
  });

  return NextResponse.json({ ok: true });
}
