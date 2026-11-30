import { NextResponse } from "next/server";
import { desc, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import {
  appConfig,
  appUserProfile,
  appUserRole,
  oauthClient,
  user,
} from "@/db/schema";
import { requireAdminSession } from "@/lib/admin-guard";

export async function GET(request: Request) {
  const guard = await requireAdminSession();
  if (!guard.ok) return guard.response;

  const url = new URL(request.url);
  const query = url.searchParams.get("q")?.trim();

  const [users, roles, profiles, allApps, allConfigs] = await Promise.all([
    query
      ? db
          .select()
          .from(user)
          .where(
            or(
              ilike(user.name, `%${query}%`),
              ilike(user.email, `%${query}%`),
            ),
          )
          .orderBy(desc(user.createdAt))
          .limit(100)
      : db.select().from(user).orderBy(desc(user.createdAt)).limit(100),
    db.select().from(appUserRole),
    db.select().from(appUserProfile),
    db.select().from(oauthClient),
    db.select().from(appConfig),
  ]);

  const configMap = new Map(allConfigs.map((c) => [c.clientId, c]));
  const appMeta = allApps.map((c) => {
    const cfg = configMap.get(c.clientId);
    return {
      clientId: c.clientId,
      name: c.name || cfg?.slug || c.clientId,
      defaultRole: cfg?.defaultRole ?? "member",
      availableRoles: cfg?.availableRoles ?? [
        { key: "admin", label: "Admin" },
        { key: "member", label: "Member" },
      ],
      customFields: cfg?.customFields ?? [],
    };
  });

  const rolesByUser = new Map<string, typeof roles>();
  for (const r of roles) {
    const arr = rolesByUser.get(r.userId) ?? [];
    arr.push(r);
    rolesByUser.set(r.userId, arr);
  }

  const profilesByUser = new Map<string, typeof profiles>();
  for (const p of profiles) {
    const arr = profilesByUser.get(p.userId) ?? [];
    arr.push(p);
    profilesByUser.set(p.userId, arr);
  }

  const formattedUsers = users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    image: u.image,
    emailVerified: u.emailVerified,
    role: u.role || "user",
    banned: Boolean(u.banned),
    createdAt: u.createdAt,
    appRoles: (rolesByUser.get(u.id) ?? []).map((r) => ({
      clientId: r.clientId,
      role: r.role,
    })),
    appProfiles: (profilesByUser.get(u.id) ?? []).map((p) => ({
      clientId: p.clientId,
      data: p.data,
      completedAt: p.completedAt,
    })),
  }));

  return NextResponse.json({
    users: formattedUsers,
    apps: appMeta,
  });
}
