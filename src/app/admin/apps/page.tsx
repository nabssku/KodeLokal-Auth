"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  AppWindow,
  Check,
  Copy,
  Loader2,
  Plus,
  Settings2,
} from "lucide-react";
import { toast } from "sonner";
import { KodeLokalMascot } from "@/components/brand/kodelokal-brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

interface AdminAppSummary {
  clientId: string;
  name: string;
  slug: string;
  tagline: string | null;
  logoUrl: string | null;
  accentColor: string;
  redirectUris: string[];
  isPublicClient: boolean;
  skipConsent: boolean;
  disabled: boolean;
  customFields: unknown[];
  userCount: number;
  consentCount: number;
}

export default function AdminAppsPage() {
  const [apps, setApps] = React.useState<AdminAppSummary[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [tagline, setTagline] = React.useState("");
  const [accentColor, setAccentColor] = React.useState("#5BA8DC");
  const [redirectUrisText, setRedirectUrisText] = React.useState(
    "http://localhost:3001/api/auth/callback/kodelokal",
  );
  const [isPublicClient, setIsPublicClient] = React.useState(false);
  const [skipConsent, setSkipConsent] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  const [secretModal, setSecretModal] = React.useState<{
    clientId: string;
    clientSecret: string | null;
    appName: string;
  } | null>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const fetchApps = React.useCallback(async () => {
    try {
      const res = await fetch("/api/admin/apps");
      if (!res.ok) throw new Error();
      const json = (await res.json()) as { apps: AdminAppSummary[] };
      setApps(json.apps ?? []);
    } catch {
      toast.error("Gagal memuat daftar aplikasi klien.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadApps = React.useCallback(async () => {
    setLoading(true);
    await fetchApps();
  }, [fetchApps]);

  React.useEffect(() => {
    let active = true;
    fetch("/api/admin/apps")
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const json = (await res.json()) as { apps: AdminAppSummary[] };
        if (active) setApps(json.apps ?? []);
      })
      .catch(() => {
        if (active) toast.error("Gagal memuat daftar aplikasi klien.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCopy = (value: string, key: string) => {
    void navigator.clipboard.writeText(value);
    setCopiedId(key);
    toast.success("Disalin ke clipboard!");
    setTimeout(() => setCopiedId(null), 1600);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const uris = redirectUrisText
      .split(/\n|,/)
      .map((u) => u.trim())
      .filter(Boolean);

    if (!name.trim() || uris.length === 0) {
      toast.error("Nama aplikasi dan minimal satu Redirect URI wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/apps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim() || undefined,
          tagline: tagline.trim() || undefined,
          accentColor,
          redirectUris: uris,
          isPublicClient,
          skipConsent,
        }),
      });
      const json = (await res.json()) as {
        clientId?: string;
        clientSecret?: string | null;
        error?: string;
      };
      if (!res.ok || !json.clientId) {
        toast.error(json.error || "Gagal membuat aplikasi klien.");
        return;
      }

      setCreateOpen(false);
      setSecretModal({
        clientId: json.clientId,
        clientSecret: json.clientSecret ?? null,
        appName: name.trim(),
      });
      setName("");
      setSlug("");
      setTagline("");
      toast.success("Aplikasi klien berhasil dibuat!");
      void loadApps();
    } catch {
      toast.error("Terjadi kesalahan saat membuat aplikasi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Aplikasi Klien</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Daftarkan web app yang ingin terhubung dengan KodeLokal SSO, atur
            branding, form pendaftaran dinamis, dan role per aplikasi.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Tambah Aplikasi Baru
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Memuat daftar aplikasi...
        </div>
      ) : apps.length === 0 ? (
        <Card className="p-10 text-center">
          <div className="mx-auto flex max-w-md flex-col items-center">
            <KodeLokalMascot mood="idea" size={96} className="mb-3" />
            <h3 className="text-base font-semibold">
              Belum Ada Aplikasi Klien Terdaftar
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Tambahkan aplikasi web pertama Anda untuk mendapatkan{" "}
              <code>client_id</code> dan mulai menguji alur SSO.
            </p>
            <Button className="mt-5" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Daftarkan Aplikasi Pertama
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {apps.map((app) => (
            <Card key={app.clientId} className="flex flex-col justify-between">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {app.logoUrl ? (
                      <img
                        src={app.logoUrl}
                        alt={app.name}
                        className="h-11 w-11 shrink-0 rounded-xl border border-border object-contain p-1"
                      />
                    ) : (
                      <div
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white"
                        style={{ backgroundColor: app.accentColor }}
                      >
                        {app.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <CardTitle className="truncate text-base">
                        {app.name}
                      </CardTitle>
                      <CardDescription className="truncate">
                        {app.tagline || `Slug: ${app.slug}`}
                      </CardDescription>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-1.5">
                    <Badge variant={app.isPublicClient ? "secondary" : "default"}>
                      {app.isPublicClient ? "Public PKCE" : "Confidential"}
                    </Badge>
                    {app.disabled ? (
                      <Badge variant="destructive">Nonaktif</Badge>
                    ) : null}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-1.5">
                  <code className="truncate text-xs text-muted-foreground">
                    {app.clientId}
                  </code>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => handleCopy(app.clientId, app.clientId)}
                  >
                    {copiedId === app.clientId ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <span>{app.userCount} pengguna</span>
                  <span>•</span>
                  <span>{app.customFields.length} field kustom</span>
                  <span>•</span>
                  <span>{app.redirectUris.length} redirect URI</span>
                </div>

                <Link href={`/admin/apps/${encodeURIComponent(app.clientId)}`}>
                  <Button variant="outline" size="sm" className="w-full">
                    <Settings2 className="h-4 w-4" />
                    Kelola Branding, Form & Integrasi
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Modal Tambah Aplikasi */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent onClose={() => setCreateOpen(false)}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AppWindow className="h-5 w-5 text-[var(--brand-accent)]" />
              Daftarkan Aplikasi Klien Baru
            </DialogTitle>
            <DialogDescription>
              Setelah dibuat, Anda dapat menyesuaikan branding, form
              pendaftaran dinamis, dan role khusus aplikasi ini.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="new-app-name">Nama Aplikasi *</Label>
                <Input
                  id="new-app-name"
                  required
                  placeholder="Mis. KodeLokal CRM"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="new-app-slug">Slug (Opsional)</Label>
                <Input
                  id="new-app-slug"
                  placeholder="kodelokal-crm"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="new-app-tagline">Tagline Singkat</Label>
                <Input
                  id="new-app-tagline"
                  placeholder="Platform manajemen pelanggan terpadu"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="new-app-accent">Warna Aksen</Label>
                <div className="flex items-center gap-2">
                  <input
                    id="new-app-accent"
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="h-10 w-12 cursor-pointer rounded-lg border border-input bg-card p-1"
                  />
                  <Input
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="new-app-uris">
                Redirect URIs * (1 per baris)
              </Label>
              <Textarea
                id="new-app-uris"
                required
                rows={3}
                value={redirectUrisText}
                onChange={(e) => setRedirectUrisText(e.target.value)}
                placeholder="https://app-anda.vercel.app/api/auth/callback/kodelokal"
              />
              <p className="text-xs text-muted-foreground">
                Gunakan <code>http://localhost:...</code> untuk pengembangan
                lokal (bukan <code>https://localhost</code>), atau{" "}
                <code>https://...</code> untuk domain produksi.
              </p>
            </div>

            <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">
                    Public Client (SPA / Mobile PKCE)
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Aktifkan jika aplikasi berjalan murni di browser tanpa
                    backend rahasia (tidak memakai client secret).
                  </p>
                </div>
                <Switch
                  checked={isPublicClient}
                  onCheckedChange={setIsPublicClient}
                />
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                <div>
                  <p className="text-sm font-medium">
                    Lewati Layar Persetujuan (Skip Consent)
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Cocok untuk aplikasi internal milik Anda sendiri.
                  </p>
                </div>
                <Switch
                  checked={skipConsent}
                  onCheckedChange={setSkipConsent}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Buat Aplikasi
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal One-Time Client Secret */}
      <Dialog
        open={Boolean(secretModal)}
        onOpenChange={(open) => {
          if (!open) setSecretModal(null);
        }}
      >
        <DialogContent onClose={() => setSecretModal(null)}>
          <DialogHeader>
            <DialogTitle>Kredensial Aplikasi — {secretModal?.appName}</DialogTitle>
            <DialogDescription>
              Salin kredensial berikut untuk dipasang ke file environment
              aplikasi klien Anda.
            </DialogDescription>
          </DialogHeader>

          {secretModal ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>Client ID</Label>
                <div className="flex items-center gap-2">
                  <Input
                    readOnly
                    value={secretModal.clientId}
                    className="font-mono text-xs"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() =>
                      handleCopy(secretModal.clientId, "modal-cid")
                    }
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {secretModal.clientSecret ? (
                <>
                  <div className="space-y-1.5">
                    <Label>Client Secret (Hanya Tampil Satu Kali)</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        readOnly
                        value={secretModal.clientSecret}
                        className="font-mono text-xs"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() =>
                          handleCopy(
                            secretModal.clientSecret!,
                            "modal-csecret",
                          )
                        }
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      Demi keamanan, <strong>client_secret</strong> disimpan
                      dalam bentuk hash dan{" "}
                      <strong>tidak akan ditampilkan lagi</strong>. Jika hilang,
                      Anda dapat membuat secret baru lewat tombol Rotate Secret.
                    </span>
                  </div>
                </>
              ) : (
                <p className="rounded-xl border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                  Aplikasi ini terdaftar sebagai <strong>Public PKCE Client</strong>{" "}
                  sehingga tidak menggunakan Client Secret.
                </p>
              )}
            </div>
          ) : null}

          <DialogFooter>
            {secretModal ? (
              <Link
                href={`/admin/apps/${encodeURIComponent(secretModal.clientId)}`}
              >
                <Button onClick={() => setSecretModal(null)}>
                  Atur Branding & Form Builder &rarr;
                </Button>
              </Link>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
