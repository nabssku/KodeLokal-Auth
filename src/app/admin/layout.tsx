import * as React from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { KodeLokalMascot } from "@/components/brand/kodelokal-brand";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/auth";

async function AdminGate({ children }: { children: React.ReactNode }) {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });

  if (!session) {
    redirect("/sign-in?callbackURL=/admin");
  }

  const role = (session.user as { role?: string | null }).role;
  if (role !== "admin") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
        <KodeLokalMascot mood="huh" size={116} className="mb-4" />
        <h1 className="text-2xl font-bold tracking-tight">
          Akses Admin Diperlukan
        </h1>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">
          Akun <strong>{session.user.email}</strong> tidak memiliki izin Super
          Admin. Masuk menggunakan akun administrator atau cek variabel{" "}
          <code>SUPER_ADMIN_EMAIL</code>.
        </p>
        <div className="mt-6 flex gap-3">
          <Link href="/account">
            <Button>Ke Portal Akun</Button>
          </Link>
          <Link href="/sign-in">
            <Button variant="outline">Ganti Akun</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <AdminShell
      userEmail={session.user.email}
      userName={session.user.name || "Admin"}
    >
      {children}
    </AdminShell>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Memeriksa akses administrator...
        </div>
      }
    >
      <AdminGate>{children}</AdminGate>
    </React.Suspense>
  );
}
