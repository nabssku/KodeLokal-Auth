"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const errorParam = searchParams.get("error");

  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      toast.error("Token reset tidak ditemukan.");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("Kata sandi baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await authClient.resetPassword({
        newPassword,
        token,
      });
      if (res.error) {
        toast.error(res.error.message || "Gagal memperbarui kata sandi.");
        return;
      }
      toast.success("Kata sandi berhasil diperbarui! Silakan masuk kembali.");
      router.push("/sign-in");
    } catch {
      toast.error("Terjadi kesalahan saat mereset kata sandi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Buat Kata Sandi Baru"
      description="Masukkan kata sandi baru yang kuat untuk akun KodeLokal SSO Anda."
      mascotMood={errorParam || !token ? "huh" : "idea"}
      footer={
        <Link
          href="/sign-in"
          className="font-semibold text-[var(--brand-accent)] hover:underline"
        >
          Kembali ke halaman Masuk
        </Link>
      }
    >
      {errorParam || !token ? (
        <div className="space-y-4 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-600 dark:text-red-400">
          <p className="font-medium">Tautan reset tidak valid atau kedaluwarsa.</p>
          <p>Silakan ajukan permintaan reset kata sandi ulang.</p>
          <Button
            variant="outline"
            className="w-full"
            onClick={() => router.push("/forgot-password")}
          >
            Ajukan Ulang Reset
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="newPassword">Kata Sandi Baru</Label>
            <Input
              id="newPassword"
              type="password"
              required
              minLength={8}
              placeholder="Minimal 8 karakter"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirmPassword">Konfirmasi Kata Sandi Baru</Label>
            <Input
              id="confirmPassword"
              type="password"
              required
              minLength={8}
              placeholder="Ulangi kata sandi baru"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <KeyRound className="h-4 w-4" />
            )}
            <span>{submitting ? "Menyimpan..." : "Simpan Kata Sandi Baru"}</span>
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Memuat halaman...
        </div>
      }
    >
      <ResetPasswordContent />
    </React.Suspense>
  );
}
