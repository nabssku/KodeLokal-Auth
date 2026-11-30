import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  account,
  appConfig,
  appUserProfile,
  appUserRole,
  oauthAccessToken,
  oauthClient,
  oauthConsent,
  oauthRefreshToken,
} from "@/db/schema";
import { auth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/sso-helpers";
import { normalizeAccentColor } from "@/lib/utils";

export async function GET() {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });
  if (!session) {
    return NextResponse.json({ error: "Belum masuk sesi." }, { status: 401 });
  }

  const userId = session.user.id;

  const [consents, profiles, roles, accounts] = await Promise.all([
    db
      .select()
      .from(oauthConsent)
      .where(eq(oauthConsent.userId, userId)),
    db
      .select()
      .from(appUserProfile)
      .where(eq(appUserProfile.userId, userId)),
    db.select().from(appUserRole).where(eq(appUserRole.userId, userId)),
    db
      .select({
        id: account.id,
        providerId: account.providerId,
        createdAt: account.createdAt,
      })
      .from(account)
      .where(eq(account.userId, userId)),
  ]);

  const clientIds = Array.from(
    new Set([
      ...consents.map((c) => c.clientId),
      ...profiles.map((p) => p.clientId),
      ...roles.map((r) => r.clientId),
    ]),
  );

  const allClients =
    clientIds.length > 0
      ? await db
          .select({
            client: oauthClient,
            config: appConfig,
          })
          .from(oauthClient)
          .leftJoin(appConfig, eq(appConfig.clientId, oauthClient.clientId))
      : [];

  const clientMap = new Map(
    allClients.map((row) => [row.client.clientId, row]),
  );
  const consentMap = new Map(consents.map((c) => [c.clientId, c]));
  const profileMap = new Map(profiles.map((p) => [p.clientId, p]));
  const roleMap = new Map(roles.map((r) => [r.clientId, r]));

  const apps = clientIds
    .map((cid) => {
      const entry = clientMap.get(cid);
      if (!entry) return null;
      const consent = consentMap.get(cid);
      const profile = profileMap.get(cid);
      const roleRow = roleMap.get(cid);
      return {
        clientId: cid,
        name: entry.client.name || entry.config?.slug || cid,
        tagline: entry.config?.tagline ?? null,
        logoUrl: entry.config?.logoUrl || entry.client.icon || null,
        accentColor: normalizeAccentColor(entry.config?.accentColor),
        role: roleRow?.role || entry.config?.defaultRole || "member",
        customFields: entry.config?.customFields ?? [],
        profileData: profile?.data ?? {},
        hasConsent: Boolean(consent),
        scopes: consent?.scopes ?? [],
        consentedAt: consent?.updatedAt ?? consent?.createdAt ?? null,
      };
    })
    .filter((a): a is NonNullable<typeof a> => Boolean(a));

  return NextResponse.json({
    apps,
    providers: accounts.map((a) => a.providerId),
    hasPasswordAccount: accounts.some((a) => a.providerId === "credential"),
  });
}

export async function DELETE(request: Request) {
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

  const now = new Date();
  await Promise.all([
    db
      .delete(oauthConsent)
      .where(
        and(
          eq(oauthConsent.userId, session.user.id),
          eq(oauthConsent.clientId, clientId),
        ),
      ),
    db
      .update(oauthAccessToken)
      .set({ revoked: now })
      .where(
        and(
          eq(oauthAccessToken.userId, session.user.id),
          eq(oauthAccessToken.clientId, clientId),
        ),
      ),
    db
      .update(oauthRefreshToken)
      .set({ revoked: now })
      .where(
        and(
          eq(oauthRefreshToken.userId, session.user.id),
          eq(oauthRefreshToken.clientId, clientId),
        ),
      ),
  ]);

  await writeAuditLog({
    actorUserId: session.user.id,
    clientId,
    action: "user.app_consent.revoked",
    ipAddress: reqHeaders.get("x-forwarded-for") ?? null,
  });

  return NextResponse.json({ ok: true });
}
