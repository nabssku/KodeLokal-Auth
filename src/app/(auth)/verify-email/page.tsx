"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Inbox, Loader2, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useClientBranding } from "@/hooks/use-client-branding";
import { authClient } from "@/lib/auth-client";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const { client } = useClientBranding();
  const initialEmail = searchParams.get("email") || "";
  const verified = searchParams.get("verified") === "true";
  const justSent = searchParams.get("sent") === "1";

  const [email, setEmail] = React.useState(initialEmail);
  const [sending, setSending] = React.useState(false);

  const signInHref = React.useMemo(() => {
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.delete("email");
    nextParams.delete("sent");
    nextParams.delete("verified");
    const qs = nextParams.toString();
    return qs ? `/sign-in?${qs}` : "/sign-in";
  }, [searchParams]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error("Masukkan alamat email Anda.");
      return;
    }
    setSending(true);
    try {
      const res = await authClient.sendVerificationEmail({
        email: email.trim(),
        callbackURL: "/verify-email?verified=true",
      });
      if (res.error) {
        toast.error(res.error.message || "Gagal mengirim email verifikasi.");
        return;
      }
      toast.success("Email verifikasi baru telah dikirim! Silakan cek kotak masuk Anda.");
    } catch {
      toast.error("Terjadi kesalahan saat mengirim email verifikasi.");
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthShell
      title={verified ? "Email Terverifikasi!" : "Cek Email Anda"}
      description={
        verified
          ? "Akun KodeLokal SSO Anda sudah aktif dan siap digunakan."
          : "Kami telah mengirimkan tautan verifikasi untuk mengaktifkan akun Anda."
      }
      client={client}
      mascotMood={verified ? "yay" : "idea"}
      footer={
        <Link
          href={signInHref}
          className="font-semibold text-[var(--brand-accent)] hover:underline"
        >
          Lanjut ke halaman Masuk
        </Link>
      }
    >
      {verified ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-foreground">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
            <span>Email Anda berhasil diverifikasi.</span>
          </div>
          <Link href={signInHref !== "/sign-in" ? signInHref : "/account"} className="block">
            <Button className="w-full">
              {signInHref !== "/sign-in"
                ? "Lanjut Masuk ke Aplikasi"
                : "Buka Portal Akun"}
            </Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {initialEmail ? (
            <div className="flex items-start gap-3 rounded-xl border border-[var(--brand-accent)]/30 bg-[var(--brand-accent)]/10 p-4 text-sm text-foreground">
              <Inbox className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand-accent)]" />
              <div className="space-y-1">
                <p className="font-medium">
                  {justSent
                    ? "Pendaftaran berhasil! Tautan verifikasi dikirim ke:"
                    : "Tautan verifikasi dikirim ke:"}
                </p>
                <p className="break-all font-mono text-xs font-semibold text-foreground">
                  {initialEmail}
                </p>
                <p className="text-xs text-muted-foreground">
                  Silakan buka kotak masuk (atau folder Spam/Promosi) lalu klik
                  tautan verifikasi sebelum masuk.
                </p>
              </div>
            </div>
          ) : null}

          <form onSubmit={handleResend} className="space-y-4">
            <p className="text-xs leading-relaxed text-muted-foreground">
              Belum menerima email verifikasi dalam beberapa menit? Masukkan
              alamat email Anda di bawah untuk mengirim ulang tautan baru.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="email">Alamat Email</Label>
              <Input
                id="email"
                type="email"
                required
                placeholder="nama@domain.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={sending}>
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <MailCheck className="h-4 w-4" />
              )}
              <span>
                {sending ? "Mengirim Ulang..." : "Kirim Ulang Email Verifikasi"}
              </span>
            </Button>
          </form>
        </div>
      )}
    </AuthShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Memuat halaman...
        </div>
      }
    >
      <VerifyEmailContent />
    </React.Suspense>
  );
}
