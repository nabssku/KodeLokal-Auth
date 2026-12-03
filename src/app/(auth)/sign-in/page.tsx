"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound, Loader2, LogIn, Mail, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import { GitHubAuthButton } from "@/components/auth/github-auth-button";
import {
  isTurnstileEnabled,
  TurnstileWidget,
} from "@/components/auth/turnstile-widget";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useClientBranding } from "@/hooks/use-client-branding";
import { authClient } from "@/lib/auth-client";

type SignInMode = "password" | "otp";

function SignInContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { client, googleEnabled, githubEnabled, isOAuthFlow, queryString, loading, error } =
    useClientBranding();

  const [mode, setMode] = React.useState<SignInMode>("password");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [otp, setOtp] = React.useState("");
  const [otpSent, setOtpSent] = React.useState(false);
  const [resendCooldown, setResendCooldown] = React.useState(0);
  const [submitting, setSubmitting] = React.useState(false);
  const [googleLoading, setGoogleLoading] = React.useState(false);
  const [githubLoading, setGithubLoading] = React.useState(false);
  const [turnstileToken, setTurnstileToken] = React.useState("");
  const [turnstileResetKey, setTurnstileResetKey] = React.useState(0);

  const nextUrl = searchParams.get("callbackURL") || "/account";

  React.useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const resetCaptcha = () => {
    setTurnstileToken("");
    setTurnstileResetKey((k) => k + 1);
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error("Mohon isi email dan kata sandi Anda.");
      return;
    }
    if (isTurnstileEnabled && !turnstileToken) {
      toast.error("Mohon selesaikan verifikasi keamanan Turnstile terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await authClient.signIn.email({
        email: email.trim(),
        password,
        callbackURL: isOAuthFlow ? undefined : nextUrl,
        fetchOptions: turnstileToken
          ? { headers: { "x-captcha-response": turnstileToken } }
          : undefined,
      });

      if (res.error) {
        resetCaptcha();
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

      const maybeData = res.data as {
        twoFactorRedirect?: boolean;
        redirect?: boolean;
        url?: string;
      } | null;

      if (maybeData?.twoFactorRedirect) {
        router.push(`/two-factor${queryString}`);
        return;
      }

      // Pada alur OAuth aktif, Better Auth redirectPlugin otomatis menavigasi
      if (!isOAuthFlow && !maybeData?.redirect) {
        toast.success("Berhasil masuk!");
        router.push(nextUrl);
        router.refresh();
      }
    } catch {
      resetCaptcha();
      toast.error("Terjadi kesalahan saat mencoba masuk.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      toast.error("Mohon masukkan alamat email Anda.");
      return;
    }
    if (isTurnstileEnabled && !turnstileToken) {
      toast.error("Mohon selesaikan verifikasi keamanan Turnstile terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await authClient.emailOtp.sendVerificationOtp({
        email: trimmedEmail,
        type: "sign-in",
        fetchOptions: turnstileToken
          ? { headers: { "x-captcha-response": turnstileToken } }
          : undefined,
      });

      if (res.error) {
        resetCaptcha();
        toast.error(res.error.message || "Gagal mengirim kode OTP.");
        return;
      }

      setOtpSent(true);
      setOtp("");
      setResendCooldown(60);
      resetCaptcha();
      toast.success(`Kode OTP 6 digit telah dikirim ke ${trimmedEmail}.`);
    } catch {
      resetCaptcha();
      toast.error("Terjadi kesalahan saat mengirim kode OTP.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    const trimmedOtp = otp.trim();
    if (!trimmedEmail || trimmedOtp.length < 6) {
      toast.error("Masukkan kode OTP 6 digit dari email Anda.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await authClient.signIn.emailOtp({
        email: trimmedEmail,
        otp: trimmedOtp,
      });

      if (res.error) {
        toast.error(res.error.message || "Kode OTP tidak valid atau kadaluarsa.");
        return;
      }

      const maybeData = res.data as {
        redirect?: boolean;
        url?: string;
      } | null;

      toast.success("Berhasil masuk dengan OTP!");
      if (maybeData?.redirect && maybeData.url) {
        window.location.assign(maybeData.url);
        return;
      }
      if (isOAuthFlow) {
        window.location.assign(`/api/auth/oauth2/authorize${queryString}`);
        return;
      }
      router.push(nextUrl);
      router.refresh();
    } catch {
      toast.error("Terjadi kesalahan saat memverifikasi kode OTP.");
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

  const handleGithubLogin = async () => {
    setGithubLoading(true);
    try {
      const res = await authClient.signIn.social({
        provider: "github",
        callbackURL: nextUrl,
      });
      if (res.error) {
        toast.error(res.error.message || "Gagal menghubungkan ke GitHub.");
        setGithubLoading(false);
      }
    } catch {
      toast.error("Terjadi kesalahan saat login GitHub.");
      setGithubLoading(false);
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

          {githubEnabled ? (
            <GitHubAuthButton
              onClick={handleGithubLogin}
              loading={githubLoading}
              label="Masuk dengan GitHub"
            />
          ) : null}

          {(googleEnabled || githubEnabled) && allowEmail ? (
            <div className="relative flex items-center justify-center">
              <Separator />
              <span className="absolute bg-card px-2.5 text-xs uppercase tracking-wider text-muted-foreground">
                atau dengan email
              </span>
            </div>
          ) : null}

          {allowEmail ? (
            <div className="space-y-4">
              {/* Toggle Kata Sandi vs Kode OTP Email */}
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-border/80 bg-muted/70 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode("password");
                    setOtpSent(false);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                    mode === "password"
                      ? "border border-border/80 bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Kata Sandi
                </button>
                <button
                  type="button"
                  onClick={() => setMode("otp")}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                    mode === "otp"
                      ? "border border-border/80 bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Mail className="h-3.5 w-3.5" />
                  Kode OTP Email
                </button>
              </div>

              {mode === "password" ? (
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

                  <TurnstileWidget
                    onToken={setTurnstileToken}
                    resetKey={turnstileResetKey}
                  />

                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <LogIn className="h-4 w-4" />
                    )}
                    <span>{submitting ? "Memproses..." : "Masuk"}</span>
                  </Button>
                </form>
              ) : !otpSent ? (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="otp-email">Alamat Email</Label>
                    <Input
                      id="otp-email"
                      type="email"
                      autoComplete="email"
                      placeholder="nama@domain.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      Kami akan mengirimkan kode masuk 6 digit ke email Anda tanpa
                      perlu kata sandi.
                    </p>
                  </div>

                  <TurnstileWidget
                    onToken={setTurnstileToken}
                    resetKey={turnstileResetKey}
                  />

                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Mail className="h-4 w-4" />
                    )}
                    <span>
                      {submitting ? "Mengirim Kode..." : "Kirim Kode OTP"}
                    </span>
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div className="rounded-xl border border-[var(--brand-accent)]/30 bg-[var(--brand-accent)]/10 p-3 text-xs text-foreground">
                    Kode 6 digit telah dikirim ke{" "}
                    <strong className="font-mono">{email}</strong>. Berlaku 5
                    menit.
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="otp-code">Kode OTP 6 Digit</Label>
                    <Input
                      id="otp-code"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      placeholder="123456"
                      value={otp}
                      onChange={(e) =>
                        setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                      className="text-center font-mono text-lg tracking-[0.35em]"
                      required
                    />
                  </div>

                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-4 w-4" />
                    )}
                    <span>
                      {submitting ? "Memverifikasi..." : "Verifikasi & Masuk"}
                    </span>
                  </Button>

                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <button
                      type="button"
                      onClick={() => {
                        setOtpSent(false);
                        setOtp("");
                      }}
                      className="hover:text-foreground hover:underline cursor-pointer"
                    >
                      Ganti email
                    </button>
                    <button
                      type="button"
                      disabled={resendCooldown > 0 || submitting}
                      onClick={(ev) => void handleSendOtp(ev)}
                      className="font-medium text-[var(--brand-accent)] hover:underline disabled:opacity-50 cursor-pointer"
                    >
                      {resendCooldown > 0
                        ? `Kirim ulang (${resendCooldown}d)`
                        : "Kirim ulang OTP"}
                    </button>
                  </div>
                </form>
              )}
            </div>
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
