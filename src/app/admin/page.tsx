import * as React from "react";
import Link from "next/link";
import { connection } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import {
  Activity,
  AppWindow,
  ArrowRight,
  KeyRound,
  Users,
} from "lucide-react";
import { KodeLokalMascot } from "@/components/brand/kodelokal-brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { db } from "@/db";
import {
  auditLog,
  oauthClient,
  oauthConsent,
  session as sessionTable,
  user,
} from "@/db/schema";

async function AdminOverviewContent() {
  await connection();

  const [
    [userCount],
    [appCount],
    [consentCount],
    [activeSessionCount],
    recentLogs,
  ] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(user),
    db.select({ count: sql<number>`count(*)::int` }).from(oauthClient),
    db.select({ count: sql<number>`count(*)::int` }).from(oauthConsent),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(sessionTable)
      .where(sql`${sessionTable.expiresAt} > NOW()`),
    db
      .select({
        id: auditLog.id,
        action: auditLog.action,
        createdAt: auditLog.createdAt,
        actorEmail: user.email,
        appName: oauthClient.name,
      })
      .from(auditLog)
      .leftJoin(user, eq(user.id, auditLog.actorUserId))
      .leftJoin(oauthClient, eq(oauthClient.clientId, auditLog.clientId))
      .orderBy(desc(auditLog.createdAt))
      .limit(8),
  ]);

  const metrics = [
    {
      label: "Total Pengguna",
      value: userCount?.count ?? 0,
      icon: Users,
      href: "/admin/users",
    },
    {
      label: "Aplikasi Klien",
      value: appCount?.count ?? 0,
      icon: AppWindow,
      href: "/admin/apps",
    },
    {
      label: "Sesi Aktif",
      value: activeSessionCount?.count ?? 0,
      icon: KeyRound,
      href: "/admin/users",
    },
    {
      label: "Otorisasi Diberikan",
      value: consentCount?.count ?? 0,
      icon: Activity,
      href: "/admin/audit",
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Dasbor Admin KodeLokal SSO
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kelola aplikasi web terhubung, formulir pendaftaran dinamis,
            branding login, dan peran pengguna (RBAC).
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/admin/apps">
              <Button size="sm">
                <AppWindow className="h-4 w-4" />
                Kelola Aplikasi Klien
              </Button>
            </Link>
          </div>
        </div>
        <KodeLokalMascot
          mood="top"
          size={88}
          className="hidden sm:block shrink-0"
        />
      </div>

      {/* Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <Link key={m.label} href={m.href}>
              <Card className="transition-colors hover:border-[var(--brand-accent)]/50">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardDescription className="font-medium">
                    {m.label}
                  </CardDescription>
                  <Icon className="h-4 w-4 text-[var(--brand-accent)]" />
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold tracking-tight">{m.value}</p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Recent Audit Logs */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Aktivitas Terbaru</CardTitle>
            <CardDescription>
              Log tindakan admin dan otorisasi pengguna terbaru.
            </CardDescription>
          </div>
          <Link href="/admin/audit">
            <Button variant="ghost" size="sm">
              Lihat Semua
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {recentLogs.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-center">
              <KodeLokalMascot mood="sleepy" size={76} className="mb-2" />
              <p className="text-sm text-muted-foreground">
                Belum ada aktivitas yang tercatat.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {recentLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">{log.action}</Badge>
                    {log.appName ? (
                      <span className="text-sm font-medium">{log.appName}</span>
                    ) : null}
                    {log.actorEmail ? (
                      <span className="text-xs text-muted-foreground">
                        oleh {log.actorEmail}
                      </span>
                    ) : null}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(log.createdAt).toLocaleString("id-ID")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminOverviewPage() {
  return (
    <React.Suspense
      fallback={
        <div className="py-12 text-center text-sm text-muted-foreground">
          Memuat statistik admin...
        </div>
      }
    >
      <AdminOverviewContent />
    </React.Suspense>
  );
}
