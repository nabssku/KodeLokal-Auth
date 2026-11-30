"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  KeyRound,
  Loader2,
  Mail,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useClientBranding } from "@/hooks/use-client-branding";
import { authClient } from "@/lib/auth-client";

type TwoFactorMode = "totp" | "backup" | "email";

function TwoFactorContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { client, isOAuthFlow, queryString } = useClientBranding();

  const [mode, setMode] = React.useState<TwoFactorMode>("totp");
  const [code, setCode] = React.useState("");
  const [trustDevice, setTrustDevice] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const [sendingOtp, setSendingOtp] = React.useState(false);
  const [emailOtpSent, setEmailOtpSent] = React.useState(false);

  const nextUrl = searchParams.get("callbackURL") || "/account";

  const handleSendEmailOtp = async () => {
    setSendingOtp(true);
    try {
      const res = await authClient.twoFactor.sendOtp();
      if (res.error) {
        toast.error(res.error.message || "Gagal mengirim kode OTP ke email.");
        return;
      }
      setEmailOtpSent(true);
      setMode("email");
      setCode("");
      toast.success("Kode verifikasi 2FA telah dikirim ke email Anda.");
    } catch {
      toast.error("Terjadi kesalahan saat mengirim kode OTP.");
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) {
      toast.error("Masukkan kode verifikasi terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    try {
      let res: {
        data?: unknown;
        error?: { message?: string } | null;
      };

      if (mode === "totp") {
        res = await authClient.twoFactor.verifyTotp({
          code: trimmed,
          trustDevice,
        });
      } else if (mode === "backup") {
        res = await authClient.twoFactor.verifyBackupCode({
          code: trimmed,
          trustDevice,
        });
      } else {
        res = await authClient.twoFactor.verifyOtp({
          code: trimmed,
          trustDevice,
        });
      }

      if (res.error) {
        toast.error(res.error.message || "Kode verifikasi tidak valid.");
        return;
      }

      toast.success("Verifikasi 2FA berhasil!");
      const maybeRedirect = res.data as {
        redirect?: boolean;
        url?: string;
      } | null;

      if (maybeRedirect?.redirect && maybeRedirect.url) {
        window.location.assign(maybeRedirect.url);
        return;
      }

      if (isOAuthFlow) {
        window.location.assign(`/api/auth/oauth2/authorize${queryString}`);
        return;
      }

      router.push(nextUrl);
      router.refresh();
    } catch {
      toast.error("Terjadi kesalahan saat memverifikasi kode 2FA.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Verifikasi Dua Langkah (2FA)"
      description="Masukkan kode keamanan dari aplikasi Authenticator atau kode cadangan Anda untuk melanjutkan."
      client={client}
      mascotMood="hm"
      footer={
        <Link
          href={`/sign-in${queryString}`}
          className="font-semibold text-[var(--brand-accent)] hover:underline"
        >
          Kembali ke halaman Masuk
        </Link>
      }
    >
      <div className="space-y-5">
        {/* Mode Switcher */}
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-border/80 bg-muted/70 p-1">
          <button
            type="button"
            onClick={() => {
              setMode("totp");
              setCode("");
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
              mode === "totp"
                ? "border border-border/80 bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            Authenticator
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("backup");
              setCode("");
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
              mode === "backup"
                ? "border border-border/80 bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            Backup Code
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("email");
              setCode("");
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
              mode === "email"
                ? "border border-border/80 bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            OTP Email
          </button>
        </div>

        {mode === "email" ? (
          <div className="rounded-xl border border-border bg-muted/40 p-3.5 text-xs text-muted-foreground">
            <p className="mb-2.5">
              {emailOtpSent
                ? "Kode 6 digit sudah dikirim ke email akun Anda. Masukkan kodenya di bawah."
                : "Tidak bisa mengakses aplikasi Authenticator? Kirim kode verifikasi 6 digit ke email Anda."}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSendEmailOtp}
              disabled={sendingOtp}
              className="w-full"
            >
              {sendingOtp ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Mail className="h-3.5 w-3.5" />
              )}
              <span>
                {sendingOtp
                  ? "Mengirim Kode..."
                  : emailOtpSent
                    ? "Kirim Ulang Kode ke Email"
                    : "Kirim Kode OTP ke Email"}
              </span>
            </Button>
          </div>
        ) : null}

        <form onSubmit={handleVerify} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="two-factor-code">
              {mode === "totp"
                ? "Kode 6 Digit Authenticator"
                : mode === "backup"
                  ? "Kode Cadangan (Backup Code)"
                  : "Kode 6 Digit dari Email"}
            </Label>
            <Input
              id="two-factor-code"
              inputMode={mode === "backup" ? "text" : "numeric"}
              autoComplete="one-time-code"
              placeholder={mode === "backup" ? "xxxxx-xxxxx" : "123456"}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className={
                mode === "backup"
                  ? "font-mono text-sm"
                  : "text-center font-mono text-lg tracking-[0.35em]"
              }
              required
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={trustDevice}
              onChange={(e) => setTrustDevice(e.target.checked)}
              className="h-4 w-4 rounded border-input accent-[var(--brand-accent)]"
            />
            <span>Percayai perangkat ini selama 30 hari</span>
          </label>

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            <span>{submitting ? "Memverifikasi..." : "Verifikasi & Masuk"}</span>
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}

export default function TwoFactorPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Memuat halaman verifikasi 2FA...
        </div>
      }
    >
      <TwoFactorContent />
    </React.Suspense>
  );
}
