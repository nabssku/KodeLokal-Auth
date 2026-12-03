import { NextResponse } from "next/server";
import { getClientAppPublicConfig } from "@/lib/sso-helpers";
import { isDatabaseConfigured } from "@/db";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const clientId = url.searchParams.get("client_id");
  const googleEnabled = Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
  );
  const githubEnabled = Boolean(
    process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET,
  );

  if (!clientId) {
    return NextResponse.json({
      client: null,
      googleEnabled,
      githubEnabled,
      databaseConfigured: isDatabaseConfigured(),
    });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database belum dikonfigurasi." },
      { status: 503 },
    );
  }

  const client = await getClientAppPublicConfig(clientId);
  if (!client) {
    return NextResponse.json(
      { error: "Aplikasi klien tidak ditemukan atau dinonaktifkan." },
      { status: 404 },
    );
  }

  return NextResponse.json({
    client,
    googleEnabled: googleEnabled && client.allowGoogleAuth,
    githubEnabled,
    databaseConfigured: true,
  });
}
