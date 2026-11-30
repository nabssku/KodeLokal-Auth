"use client";

import * as React from "react";
import Link from "next/link";
import { Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import {
  isTurnstileEnabled,
  TurnstileWidget,
} from "@/components/auth/turnstile-widget";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useClientBranding } from "@/hooks/use-client-branding";
import { authClient } from "@/lib/auth-client";

function ForgotPasswordContent() {
  const { client, queryString } = useClientBranding();
  const [email, setEmail] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [sent, setSent] = React.useState(false);
  const [turnstileToken, setTurnstileToken] = React.useState("");
  const [turnstileResetKey, setTurnstileResetKey] = React.useState(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    if (isTurnstileEnabled && !turnstileToken) {
      toast.error("Mohon selesaikan verifikasi keamanan Turnstile terlebih dahulu.");
      return;
    }
    setSubmitting(true);
    try {
      const redirectTo = `${window.location.origin}/reset-password${queryString}`;
      const res = await authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo,
        fetchOptions: turnstileToken
          ? { headers: { "x-captcha-response": turnstileToken } }
          : undefined,
      });
      if (res.error) {
        setTurnstileToken("");
        setTurnstileResetKey((k) => k + 1);
        toast.error(res.error.message || "Gagal mengirim tautan reset.");
        return;
      }
      setSent(true);
      toast.success("Instruksi reset kata sandi telah dikirim.");
    } catch {
      setTurnstileToken("");
      setTurnstileResetKey((k) => k + 1);
      toast.error("Terjadi kesalahan saat memproses permintaan.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Lupa Kata Sandi?"
      description="Masukkan email Anda untuk menerima tautan pengaturan ulang kata sandi."
      client={client}
      mascotMood={sent ? "yay" : "hm"}
      footer={
        <Link
          href={`/sign-in${queryString}`}
          className="font-semibold text-[var(--brand-accent)] hover:underline"
        >
          Kembali ke halaman Masuk
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-foreground">
          <p className="font-medium">Cek kotak masuk email Anda!</p>
          <p className="text-muted-foreground">
            Jika alamat <strong>{email}</strong> terdaftar, tautan untuk membuat
            kata sandi baru telah dikirimkan. (Pada mode pengembangan lokal tanpa
            Resend, cek log terminal server.)
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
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
            <span>{submitting ? "Mengirim..." : "Kirim Tautan Reset"}</span>
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

export default function ForgotPasswordPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Memuat halaman...
        </div>
      }
    >
      <ForgotPasswordContent />
    </React.Suspense>
  );
}
