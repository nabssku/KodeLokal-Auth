import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { appConfig, appUserProfile } from "@/db/schema";
import { auth } from "@/lib/auth";
import { buildDynamicZodSchema } from "@/lib/custom-fields";
import { ensureUserAppRole, writeAuditLog } from "@/lib/sso-helpers";

const profilePayloadSchema = z.object({
  clientId: z.string().min(1, "clientId wajib disertakan"),
  data: z.record(z.string(), z.unknown()),
  mode: z.enum(["onboarding", "account_edit"]).optional(),
});

export async function GET(request: Request) {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });
  if (!session) {
    return NextResponse.json({ error: "Belum masuk sesi." }, { status: 401 });
  }

  const url = new URL(request.url);
  const clientId = url.searchParams.get("client_id");
  if (!clientId) {
    return NextResponse.json(
      { error: "Parameter client_id wajib ada." },
      { status: 400 },
    );
  }

  const rows = await db
    .select()
    .from(appUserProfile)
    .where(
      and(
        eq(appUserProfile.userId, session.user.id),
        eq(appUserProfile.clientId, clientId),
      ),
    )
    .limit(1);

  return NextResponse.json({
    profile: rows[0] ?? null,
  });
}

export async function POST(request: Request) {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });
  if (!session) {
    return NextResponse.json({ error: "Belum masuk sesi." }, { status: 401 });
  }

  const json = await request.json().catch(() => null);
  const parsedBody = profilePayloadSchema.safeParse(json);
  if (!parsedBody.success) {
    return NextResponse.json(
      { error: "Payload profil tidak valid.", issues: parsedBody.error.issues },
      { status: 400 },
    );
  }

  const { clientId, data, mode } = parsedBody.data;

  const configRows = await db
    .select()
    .from(appConfig)
    .where(eq(appConfig.clientId, clientId))
    .limit(1);

  const config = configRows[0];
  if (!config) {
    return NextResponse.json(
      { error: "Konfigurasi aplikasi tidak ditemukan." },
      { status: 404 },
    );
  }

  const existingRows = await db
    .select()
    .from(appUserProfile)
    .where(
      and(
        eq(appUserProfile.userId, session.user.id),
        eq(appUserProfile.clientId, clientId),
      ),
    )
    .limit(1);

  const existingData = (existingRows[0]?.data ?? {}) as Record<
    string,
    string | number | boolean
  >;

  const fields = config.customFields ?? [];
  const targetFields =
    mode === "account_edit"
      ? fields.filter((f) => f.editableByUser)
      : fields;

  const validator = buildDynamicZodSchema(targetFields);
  const candidateData: Record<string, unknown> = {};
  for (const field of targetFields) {
    candidateData[field.key] = data[field.key];
  }

  const validated = validator.safeParse(candidateData);
  if (!validated.success) {
    return NextResponse.json(
      {
        error:
          validated.error.issues[0]?.message ||
          "Mohon periksa kembali isian formulir.",
        issues: validated.error.issues,
      },
      { status: 422 },
    );
  }

  const mergedData: Record<string, string | number | boolean> = {
    ...existingData,
  };
  for (const [key, value] of Object.entries(validated.data)) {
    if (value !== undefined) {
      mergedData[key] = value as string | number | boolean;
    } else if (mode === "account_edit") {
      delete mergedData[key];
    }
  }

  const now = new Date();
  if (existingRows[0]) {
    await db
      .update(appUserProfile)
      .set({
        data: mergedData,
        completedAt: now,
        updatedAt: now,
      })
      .where(eq(appUserProfile.id, existingRows[0].id));
  } else {
    await db.insert(appUserProfile).values({
      id: crypto.randomUUID(),
      userId: session.user.id,
      clientId,
      data: mergedData,
      completedAt: now,
    });
  }

  const assignedRole = await ensureUserAppRole(session.user.id, clientId);

  await writeAuditLog({
    actorUserId: session.user.id,
    clientId,
    action:
      mode === "account_edit"
        ? "user.app_profile.updated"
        : "user.app_profile.completed",
    metadata: { keys: Object.keys(mergedData), role: assignedRole },
    ipAddress: reqHeaders.get("x-forwarded-for") ?? null,
  });

  return NextResponse.json({
    ok: true,
    data: mergedData,
    role: assignedRole,
  });
}
