"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, LogIn } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useClientBranding } from "@/hooks/use-client-branding";
import { authClient } from "@/lib/auth-client";

function SignInContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { client, googleEnabled, isOAuthFlow, queryString, loading, error } =
    useClientBranding();

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [googleLoading, setGoogleLoading] = React.useState(false);

  const nextUrl = searchParams.get("callbackURL") || "/account";

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error("Mohon isi email dan kata sandi Anda.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await authClient.signIn.email({
        email: email.trim(),
        password,
        callbackURL: isOAuthFlow ? undefined : nextUrl,
      });

      if (res.error) {
        if (res.error.status === 403) {
          toast.error(
            "Email Anda belum diverifikasi. Silakan cek kotak masuk atau kirim ulang tautan verifikasi.",
          );
          router.push(
            `/verify-email?email=${encodeURIComponent(email.trim())}`,
          );
          return;
        }
        toast.error(res.error.message || "Email atau kata sandi salah.");
        return;
      }

      // Pada alur OAuth aktif, Better Auth redirectPlugin otomatis menavigasi
      const maybeRedirect = res.data as { redirect?: boolean; url?: string } | null;
      if (!isOAuthFlow && !maybeRedirect?.redirect) {
        toast.success("Berhasil masuk!");
        router.push(nextUrl);
        router.refresh();
      }
    } catch {
      toast.error("Terjadi kesalahan saat mencoba masuk.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    try {
      const res = await authClient.signIn.social({
        provider: "google",
        callbackURL: nextUrl,
      });
      if (res.error) {
        toast.error(res.error.message || "Gagal menghubungkan ke Google.");
        setGoogleLoading(false);
      }
    } catch {
      toast.error("Terjadi kesalahan saat login Google.");
      setGoogleLoading(false);
    }
  };

  const allowEmail = client ? client.allowEmailPassword : true;
  const allowSignUp = client ? client.allowSignUp : true;

  return (
    <AuthShell
      title={client ? `Masuk ke ${client.name}` : "Masuk ke Akun Anda"}
      description="Gunakan akun terpusat KodeLokal SSO untuk melanjutkan."
      client={client}
      mascotMood={error ? "huh" : "hello"}
      footer={
        allowSignUp ? (
          <span>
            Belum punya akun?{" "}
            <Link
              href={`/sign-up${queryString}`}
              className="font-semibold text-[var(--brand-accent)] hover:underline"
            >
              Daftar sekarang
            </Link>
          </span>
        ) : (
          <span>Pendaftaran baru dinonaktifkan untuk aplikasi ini.</span>
        )
      }
    >
      {error ? (
        <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Memuat konfigurasi aplikasi...
        </div>
      ) : (
        <div className="space-y-5">
          {googleEnabled ? (
            <GoogleAuthButton
              onClick={handleGoogleLogin}
              loading={googleLoading}
              label="Masuk dengan Google"
            />
          ) : null}

          {googleEnabled && allowEmail ? (
            <div className="relative flex items-center justify-center">
              <Separator />
              <span className="absolute bg-card px-2.5 text-xs uppercase tracking-wider text-muted-foreground">
                atau dengan email
              </span>
            </div>
          ) : null}

          {allowEmail ? (
            <form onSubmit={handleEmailLogin} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Alamat Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="nama@domain.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Kata Sandi</Label>
                  <Link
                    href={`/forgot-password${queryString}`}
                    className="text-xs font-medium text-[var(--brand-accent)] hover:underline"
                  >
                    Lupa kata sandi?
                  </Link>
                </div>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogIn className="h-4 w-4" />
                )}
                <span>{submitting ? "Memproses..." : "Masuk"}</span>
              </Button>
            </form>
          ) : null}

          {!googleEnabled && !allowEmail ? (
            <p className="rounded-lg border border-border bg-muted/50 p-4 text-center text-sm text-muted-foreground">
              Belum ada metode masuk yang diaktifkan untuk aplikasi ini. Hubungi
              administrator.
            </p>
          ) : null}
        </div>
      )}
    </AuthShell>
  );
}

export default function SignInPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Memuat halaman masuk...
        </div>
      }
    >
      <SignInContent />
    </React.Suspense>
  );
}
