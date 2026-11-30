import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/sso-helpers";

const setPasswordSchema = z.object({
  newPassword: z.string().min(8, "Kata sandi minimal 8 karakter"),
});

export async function POST(request: Request) {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });
  if (!session) {
    return NextResponse.json({ error: "Belum masuk sesi." }, { status: 401 });
  }

  const json = await request.json().catch(() => null);
  const parsed = setPasswordSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Kata sandi tidak valid." },
      { status: 400 },
    );
  }

  try {
    await auth.api.setPassword({
      headers: reqHeaders,
      body: { newPassword: parsed.data.newPassword },
    });

    await writeAuditLog({
      actorUserId: session.user.id,
      action: "user.password.set",
      ipAddress: reqHeaders.get("x-forwarded-for") ?? null,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal menambahkan kata sandi.",
      },
      { status: 400 },
    );
  }
}
