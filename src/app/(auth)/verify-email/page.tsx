"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get("email") || "";
  const verified = searchParams.get("verified") === "true";

  const [email, setEmail] = React.useState(initialEmail);
  const [sending, setSending] = React.useState(false);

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
        callbackURL: "/account",
      });
      if (res.error) {
        toast.error(res.error.message || "Gagal mengirim email verifikasi.");
        return;
      }
      toast.success("Email verifikasi baru telah dikirim!");
    } catch {
      toast.error("Terjadi kesalahan saat mengirim email verifikasi.");
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthShell
      title={verified ? "Email Terverifikasi!" : "Verifikasi Alamat Email"}
      description={
        verified
          ? "Akun KodeLokal SSO Anda sudah aktif dan siap digunakan."
          : "Cek kotak masuk Anda dan klik tautan verifikasi untuk mengaktifkan akun."
      }
      mascotMood={verified ? "yay" : "hm"}
      footer={
        <Link
          href="/sign-in"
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
          <Link href="/account" className="block">
            <Button className="w-full">Buka Portal Akun</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleResend} className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Belum menerima email verifikasi? Masukkan email Anda di bawah untuk
            mengirim ulang tautan. (Saat development tanpa Resend, cek log
            terminal server.)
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
