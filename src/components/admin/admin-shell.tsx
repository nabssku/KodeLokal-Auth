"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  AppWindow,
  KeyRound,
  LayoutDashboard,
  LogOut,
  UserCircle,
  Users,
} from "lucide-react";
import { KodeLokalLogo } from "@/components/brand/kodelokal-brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/admin", label: "Ringkasan", icon: LayoutDashboard, exact: true },
  { href: "/admin/apps", label: "Aplikasi Klien", icon: AppWindow },
  { href: "/admin/users", label: "Pengguna & Role", icon: Users },
  { href: "/admin/tokens", label: "Token API", icon: KeyRound },
  { href: "/admin/audit", label: "Audit Log", icon: Activity },
];

export function AdminShell({
  userEmail,
  userName,
  children,
}: {
  userEmail: string;
  userName: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const handleSignOut = async () => {
    await authClient.signOut();
    router.push("/sign-in");
    router.refresh();
  };

  const initials = userName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "AD";

  return (
    <div className="min-h-screen bg-background lg:flex">
      {/* Sidebar */}
      <aside className="flex w-full flex-col border-b border-border/80 bg-card/95 backdrop-blur-sm lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="flex h-16 items-center justify-between border-b border-border/80 px-5">
          <Link href="/admin" className="transition-opacity hover:opacity-90">
            <KodeLokalLogo size="sm" />
          </Link>
          <ThemeToggle className="lg:hidden" />
        </div>

        <nav className="flex flex-1 gap-1 overflow-x-auto p-3 lg:flex-col lg:overflow-visible">
          <p className="hidden px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80 lg:block">
            Manajemen SSO
          </p>
          {NAV_ITEMS.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium transition-all",
                  active
                    ? "border border-[var(--brand-accent)]/25 bg-[var(--brand-accent)]/12 font-semibold text-[#1e6fa3] shadow-2xs dark:text-[#7cc4f0]"
                    : "border border-transparent text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    active ? "text-[var(--brand-accent)]" : "opacity-80",
                  )}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <div className="my-2 hidden border-t border-border/80 lg:block" />
          <p className="hidden px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80 lg:block">
            Pengguna
          </p>

          <Link
            href="/account"
            className="flex items-center gap-2.5 whitespace-nowrap rounded-xl border border-transparent px-3 py-2 text-sm font-medium text-muted-foreground transition-all hover:bg-muted/70 hover:text-foreground"
          >
            <UserCircle className="h-4 w-4 shrink-0 opacity-80" />
            <span>Portal Akun</span>
          </Link>
        </nav>

        <div className="hidden border-t border-border/80 p-3.5 lg:block">
          <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-muted/40 p-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-accent)]/15 text-xs font-bold text-[#1e6fa3] dark:text-[#7cc4f0]">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-foreground">
                  {userName}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {userEmail}
                </p>
              </div>
            </div>
            <ThemeToggle />
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={handleSignOut}
          >
            <LogOut className="h-4 w-4" />
            <span>Keluar</span>
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
