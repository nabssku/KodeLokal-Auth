"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Check, Loader2, ShieldAlert, X } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useClientBranding } from "@/hooks/use-client-branding";
import { authClient } from "@/lib/auth-client";

const SCOPE_LABELS: Record<string, { title: string; desc: string }> = {
  openid: {
    title: "Identitas SSO",
    desc: "Mengonfirmasi identitas unik Anda melalui OpenID Connect.",
  },
  profile: {
    title: "Profil & Peran Aplikasi",
    desc: "Mengakses nama tampilan, foto profil, role, serta data profil khusus aplikasi.",
  },
  email: {
    title: "Alamat Email",
    desc: "Melihat alamat email terverifikasi Anda.",
  },
  offline_access: {
    title: "Sesi Berkelanjutan",
    desc: "Menjaga Anda tetap masuk secara aman tanpa harus login berulang kali.",
  },
};

function ConsentContent() {
  const searchParams = useSearchParams();
  const { client, loading, error } = useClientBranding();
  const { data: sessionData } = authClient.useSession();
  const [submitting, setSubmitting] = React.useState<"accept" | "deny" | null>(
    null,
  );

  const scopes = React.useMemo(() => {
    const raw = searchParams.get("scope") || "openid profile email";
    return raw
      .split(" ")
      .map((s) => s.trim())
      .filter(Boolean);
  }, [searchParams]);

  const handleDecision = async (accept: boolean) => {
    setSubmitting(accept ? "accept" : "deny");
    try {
      const res = await authClient.oauth2.consent({ accept });
      if (res.error) {
        toast.error(res.error.message || "Gagal memproses persetujuan.");
        setSubmitting(null);
      }
    } catch {
      toast.error("Terjadi kesalahan saat memproses persetujuan.");
      setSubmitting(null);
    }
  };

  return (
    <AuthShell
      title={`Izinkan ${client?.name || "Aplikasi"} Mengakses Akun?`}
      description="Tinjau hak akses yang diminta aplikasi sebelum Anda melanjutkan."
      client={client}
      mascotMood={error ? "huh" : "hm"}
    >
      {error ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </div>
      ) : loading ? (
        <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Memuat detail izin...
        </div>
      ) : (
        <div className="space-y-5">
          {sessionData?.user ? (
            <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-3">
              <Avatar
                src={sessionData.user.image}
                name={sessionData.user.name}
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {sessionData.user.name}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {sessionData.user.email}
                </p>
              </div>
            </div>
          ) : null}

          <div className="space-y-2.5 rounded-xl border border-border bg-muted/20 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Izin yang Diminta
            </p>
            <ul className="space-y-3">
              {scopes.map((scope) => {
                const info = SCOPE_LABELS[scope] ?? {
                  title: scope,
                  desc: `Akses scope ${scope}`,
                };
                return (
                  <li key={scope} className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]">
                      <Check className="h-3.5 w-3.5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {info.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {info.desc}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-border bg-card p-3 text-xs text-muted-foreground">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#EB6E1F]" />
            <span>
              Anda dapat mencabut akses aplikasi ini kapan saja melalui{" "}
              <strong>Portal Akun KodeLokal</strong>.
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={submitting !== null}
              onClick={() => handleDecision(false)}
            >
              {submitting === "deny" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <X className="h-4 w-4" />
              )}
              <span>Tolak</span>
            </Button>
            <Button
              type="button"
              disabled={submitting !== null}
              onClick={() => handleDecision(true)}
            >
              {submitting === "accept" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              <span>Izinkan Akses</span>
            </Button>
          </div>
        </div>
      )}
    </AuthShell>
  );
}

export default function ConsentPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Memuat halaman persetujuan...
        </div>
      }
    >
      <ConsentContent />
    </React.Suspense>
  );
}
