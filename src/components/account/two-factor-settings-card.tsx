"use client";

import * as React from "react";
import QRCode from "qrcode";
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";

export function TwoFactorSettingsCard({
  twoFactorEnabled,
  hasPasswordAccount,
  onChanged,
}: {
  twoFactorEnabled: boolean;
  hasPasswordAccount: boolean;
  onChanged: () => void;
}) {
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  // Setup state
  const [setupUri, setSetupUri] = React.useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = React.useState<string | null>(null);
  const [totpCode, setTotpCode] = React.useState("");
  const [verifying, setVerifying] = React.useState(false);

  // Backup codes display
  const [backupCodes, setBackupCodes] = React.useState<string[] | null>(null);
  const [copiedCodes, setCopiedCodes] = React.useState(false);

  const manualSecret = React.useMemo(() => {
    if (!setupUri) return null;
    try {
      return new URL(setupUri).searchParams.get("secret");
    } catch {
      return null;
    }
  }, [setupUri]);

  const handleStartEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      toast.error("Masukkan kata sandi akun Anda terlebih dahulu.");
      return;
    }
    setLoading(true);
    try {
      const res = await authClient.twoFactor.enable({ password });
      if (res.error || !res.data || !("totpURI" in res.data) || !res.data.totpURI) {
        toast.error(
          res.error?.message || "Gagal memulai aktivasi 2FA. Periksa kata sandi Anda.",
        );
        return;
      }
      const { totpURI, backupCodes: codes } = res.data;
      const dataUrl = await QRCode.toDataURL(totpURI, {
        width: 200,
        margin: 2,
      });
      setSetupUri(totpURI);
      setQrDataUrl(dataUrl);
      setBackupCodes(codes ?? null);
      setPassword("");
      toast.success("Pindai QR code di aplikasi Authenticator lalu masukkan kode 6 digit.");
    } catch {
      toast.error("Terjadi kesalahan saat memulai aktivasi 2FA.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySetup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = totpCode.trim();
    if (cleaned.length < 6) {
      toast.error("Masukkan kode 6 digit dari aplikasi Authenticator.");
      return;
    }
    setVerifying(true);
    try {
      const res = await authClient.twoFactor.verifyTotp({ code: cleaned });
      if (res.error) {
        toast.error(res.error.message || "Kode 6 digit tidak valid.");
        return;
      }
      setSetupUri(null);
      setQrDataUrl(null);
      setTotpCode("");
      toast.success("Autentikasi 2 Langkah (2FA) berhasil diaktifkan!");
      onChanged();
    } catch {
      toast.error("Terjadi kesalahan saat memverifikasi kode 2FA.");
    } finally {
      setVerifying(false);
    }
  };

  const handleRegenerateBackupCodes = async () => {
    if (!password) {
      toast.error("Masukkan kata sandi Anda untuk membuat kode cadangan baru.");
      return;
    }
    setLoading(true);
    try {
      const res = await authClient.twoFactor.generateBackupCodes({ password });
      if (res.error || !res.data?.backupCodes) {
        toast.error(res.error?.message || "Gagal membuat ulang kode cadangan.");
        return;
      }
      setBackupCodes(res.data.backupCodes);
      setPassword("");
      toast.success("Kode cadangan baru berhasil dibuat. Simpan di tempat aman!");
    } catch {
      toast.error("Terjadi kesalahan saat membuat kode cadangan.");
    } finally {
      setLoading(false);
    }
  };

  const handleDisable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      toast.error("Masukkan kata sandi Anda untuk menonaktifkan 2FA.");
      return;
    }
    setLoading(true);
    try {
      const res = await authClient.twoFactor.disable({ password });
      if (res.error) {
        toast.error(res.error.message || "Gagal menonaktifkan 2FA.");
        return;
      }
      setPassword("");
      setBackupCodes(null);
      setSetupUri(null);
      setQrDataUrl(null);
      toast.success("Autentikasi 2 Langkah (2FA) telah dinonaktifkan.");
      onChanged();
    } catch {
      toast.error("Terjadi kesalahan saat menonaktifkan 2FA.");
    } finally {
      setLoading(false);
    }
  };

  const copyAllBackupCodes = () => {
    if (!backupCodes?.length) return;
    void navigator.clipboard.writeText(backupCodes.join("\n"));
    setCopiedCodes(true);
    toast.success("Semua kode cadangan disalin!");
    setTimeout(() => setCopiedCodes(false), 1800);
  };

  return (
    <Card className="md:col-span-2">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div>
          <div className="flex items-center gap-2">
            <CardTitle>Autentikasi Dua Langkah (2FA / MFA)</CardTitle>
            <Badge variant={twoFactorEnabled ? "success" : "secondary"}>
              {twoFactorEnabled ? "Aktif" : "Nonaktif"}
            </Badge>
          </div>
          <CardDescription className="mt-1">
            Lindungi akun KodeLokal SSO Anda dengan kode 6 digit dari Google
            Authenticator, Authy, atau 1Password, lengkap dengan kode cadangan.
          </CardDescription>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand-accent)]/12 text-[var(--brand-accent)]">
          <Smartphone className="h-5 w-5" />
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {!hasPasswordAccount ? (
          <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
            Akun Anda saat ini hanya terhubung ke Google. Silakan buat kata
            sandi terlebih dahulu pada kartu{" "}
            <strong className="text-foreground">Buat Kata Sandi Akun</strong> di
            atas untuk dapat mengaktifkan 2FA.
          </div>
        ) : setupUri && qrDataUrl ? (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-muted/30 p-5 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrDataUrl}
                alt="QR Code Authenticator 2FA"
                className="h-44 w-44 rounded-xl border border-border bg-white p-2 shadow-xs"
              />
              <p className="mt-3 text-xs text-muted-foreground">
                Pindai QR code ini menggunakan Google Authenticator / Authy.
              </p>
              {manualSecret ? (
                <div className="mt-3 flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5">
                  <code className="text-[11px] font-semibold">
                    {manualSecret}
                  </code>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => {
                      void navigator.clipboard.writeText(manualSecret);
                      toast.success("Kunci manual 2FA disalin!");
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : null}
            </div>

            <form
              onSubmit={handleVerifySetup}
              className="flex flex-col justify-center space-y-4"
            >
              <div className="space-y-1.5">
                <Label htmlFor="verify-totp">
                  Masukkan Kode 6 Digit dari Aplikasi Authenticator
                </Label>
                <Input
                  id="verify-totp"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="123456"
                  value={totpCode}
                  onChange={(e) =>
                    setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  className="text-center font-mono text-lg tracking-[0.35em]"
                  required
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={verifying} className="flex-1">
                  {verifying ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" />
                  )}
                  <span>
                    {verifying ? "Memverifikasi..." : "Konfirmasi & Aktifkan"}
                  </span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setSetupUri(null);
                    setQrDataUrl(null);
                    setTotpCode("");
                  }}
                >
                  Batal
                </Button>
              </div>
            </form>
          </div>
        ) : twoFactorEnabled ? (
          <form onSubmit={handleDisable} className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-foreground">
              <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-500" />
              <span>
                Akun Anda dilindungi oleh Autentikasi Dua Langkah (Authenticator
                App + Kode Cadangan).
              </span>
            </div>

            <div className="max-w-md space-y-1.5">
              <Label htmlFor="tfa-manage-pass">
                Konfirmasi Kata Sandi untuk Mengelola 2FA
              </Label>
              <Input
                id="tfa-manage-pass"
                type="password"
                placeholder="Masukkan kata sandi Anda"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={loading}
                onClick={() => void handleRegenerateBackupCodes()}
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
                <span>Buat Ulang Kode Cadangan</span>
              </Button>
              <Button type="submit" variant="destructive" disabled={loading}>
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ShieldOff className="h-4 w-4" />
                )}
                <span>Nonaktifkan 2FA</span>
              </Button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleStartEnable} className="max-w-md space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="tfa-enable-pass">
                Konfirmasi Kata Sandi Akun
              </Label>
              <Input
                id="tfa-enable-pass"
                type="password"
                required
                placeholder="Masukkan kata sandi Anda"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={loading}>
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              <span>
                {loading ? "Menyiapkan..." : "Aktifkan 2FA (Authenticator App)"}
              </span>
            </Button>
          </form>
        )}

        {backupCodes && backupCodes.length > 0 ? (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Simpan Kode Cadangan (Backup Codes) Anda
                </p>
                <p className="text-xs text-muted-foreground">
                  Setiap kode hanya dapat digunakan satu kali jika Anda
                  kehilangan akses ke aplikasi Authenticator.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={copyAllBackupCodes}
              >
                {copiedCodes ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedCodes ? "Tersalin" : "Salin Semua"}</span>
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {backupCodes.map((c) => (
                <code
                  key={c}
                  className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-center font-mono text-xs font-semibold text-foreground"
                >
                  {c}
                </code>
              ))}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
