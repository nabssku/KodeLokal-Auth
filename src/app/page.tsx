import * as React from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

async function RootRedirectGate(): Promise<React.ReactNode> {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });

  if (!session) {
    return redirect("/sign-in");
  }

  const role = (session.user as { role?: string | null }).role;
  if (role === "admin") {
    return redirect("/admin");
  }

  return redirect("/account");
}

export default function RootPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Mengarahkan...
        </div>
      }
    >
      <RootRedirectGate />
    </React.Suspense>
  );
}
