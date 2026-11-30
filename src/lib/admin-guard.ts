import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "./auth";

export async function requireAdminSession(request?: Request) {
  const reqHeaders = await headers();

  if (request && request.method !== "GET" && request.method !== "HEAD") {
    const origin = request.headers.get("origin");
    const host = request.headers.get("host");
    if (origin) {
      try {
        const originHost = new URL(origin).host;
        const allowedHost = host
          ? host
          : process.env.NEXT_PUBLIC_APP_URL
            ? new URL(process.env.NEXT_PUBLIC_APP_URL).host
            : null;
        if (allowedHost && originHost !== allowedHost) {
          return {
            ok: false as const,
            response: NextResponse.json(
              { error: "Origin permintaan tidak diizinkan (CSRF)." },
              { status: 403 },
            ),
          };
        }
      } catch {
        return {
          ok: false as const,
          response: NextResponse.json(
            { error: "Header Origin tidak valid." },
            { status: 403 },
          ),
        };
      }
    }
  }

  const session = await auth.api.getSession({ headers: reqHeaders });
  if (!session) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Silakan masuk terlebih dahulu." },
        { status: 401 },
      ),
    };
  }

  const role = (session.user as { role?: string | null }).role;
  if (role !== "admin") {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Akses ditolak. Khusus administrator." },
        { status: 403 },
      ),
    };
  }

  return {
    ok: true as const,
    session,
    reqHeaders,
  };
}

/**
 * Mengekstrak pesan & HTTP status yang jelas dari Better Auth APIError atau error umum.
 */
export function formatAdminErrorResponse(
  err: unknown,
  fallbackMessage: string,
) {
  console.error(`[KodeLokal-Auth Admin API] ${fallbackMessage}:`, err);
  const maybeApiErr = err as {
    statusCode?: number;
    body?: { error_description?: string; message?: string; error?: string };
    message?: string;
  } | null;

  const rawMessage =
    maybeApiErr?.body?.error_description ||
    maybeApiErr?.body?.message ||
    (err instanceof Error ? err.message : null) ||
    fallbackMessage;

  const message = rawMessage.includes(
    "web clients require https redirect URIs on non-loopback hosts",
  )
    ? "Redirect URI tidak valid: gunakan http://localhost:... untuk pengembangan lokal (bukan https://localhost), atau https://... untuk domain produksi."
    : rawMessage;

  const status =
    typeof maybeApiErr?.statusCode === "number" &&
    maybeApiErr.statusCode >= 400 &&
    maybeApiErr.statusCode < 600
      ? maybeApiErr.statusCode
      : 500;

  return NextResponse.json({ error: message }, { status });
}
