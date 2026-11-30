"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  FormInput,
  KeyRound,
  Loader2,
  Palette,
  Plus,
  RefreshCw,
  Save,
  Settings,
  Shield,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { FormBuilder } from "@/components/admin/form-builder";
import { IntegrationGuide } from "@/components/admin/integration-guide";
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
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  sanitizeFieldKey,
  type AppRoleDefinition,
  type CustomFieldDefinition,
} from "@/lib/custom-fields";
import { getContrastForeground, normalizeAccentColor } from "@/lib/utils";

interface AppDetail {
  clientId: string;
  name: string;
  slug: string;
  tagline: string | null;
  logoUrl: string | null;
  accentColor: string;
  redirectUris: string[];
  postLogoutRedirectUris: string[];
  skipConsent: boolean;
  disabled: boolean;
  isPublicClient: boolean;
  allowSignUp: boolean;
  allowGoogleAuth: boolean;
  allowEmailPassword: boolean;
  defaultRole: string;
  availableRoles: AppRoleDefinition[];
  customFields: CustomFieldDefinition[];
  stats: { users: number; profiles: number; consents: number };
}

const COLOR_PRESETS = [
  { label: "KodeLokal Blue", hex: "#5BA8DC" },
  { label: "KodeLokal Orange", hex: "#EB6E1F" },
  { label: "Emerald", hex: "#10B981" },
  { label: "Indigo", hex: "#6366F1" },
  { label: "Rose", hex: "#F43F5E" },
  { label: "Zinc Dark", hex: "#18181B" },
];

export default function AdminAppDetailPage() {
  const params = useParams<{ clientId: string }>();
  const router = useRouter();
  const clientId = decodeURIComponent(params.clientId);

  const [app, setApp] = React.useState<AppDetail | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  // Editable states
  const [name, setName] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [redirectUrisText, setRedirectUrisText] = React.useState("");
  const [postLogoutText, setPostLogoutText] = React.useState("");
  const [skipConsent, setSkipConsent] = React.useState(false);
  const [disabled, setDisabled] = React.useState(false);

  const [tagline, setTagline] = React.useState("");
  const [logoUrl, setLogoUrl] = React.useState("");
  const [accentColor, setAccentColor] = React.useState("#5BA8DC");
  const [allowSignUp, setAllowSignUp] = React.useState(true);
  const [allowGoogleAuth, setAllowGoogleAuth] = React.useState(true);
  const [allowEmailPassword, setAllowEmailPassword] = React.useState(true);

  const [customFields, setCustomFields] = React.useState<
    CustomFieldDefinition[]
  >([]);
  const [availableRoles, setAvailableRoles] = React.useState<
    AppRoleDefinition[]
  >([]);
  const [defaultRole, setDefaultRole] = React.useState("member");

  const [newRoleKey, setNewRoleKey] = React.useState("");
  const [newRoleLabel, setNewRoleLabel] = React.useState("");
  const [newRoleDesc, setNewRoleDesc] = React.useState("");

  const [rotatedSecret, setRotatedSecret] = React.useState<string | null>(null);
  const [rotating, setRotating] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [copiedId, setCopiedId] = React.useState(false);

  const fetchApp = React.useCallback(async () => {
    try {
      const res = await fetch(
        `/api/admin/apps/${encodeURIComponent(clientId)}`,
      );
      if (!res.ok) throw new Error();
      const json = (await res.json()) as { app: AppDetail };
      const data = json.app;
      setApp(data);
      setName(data.name);
      setSlug(data.slug);
      setRedirectUrisText(data.redirectUris.join("\n"));
      setPostLogoutText(data.postLogoutRedirectUris.join("\n"));
      setSkipConsent(data.skipConsent);
      setDisabled(data.disabled);
      setTagline(data.tagline ?? "");
      setLogoUrl(data.logoUrl ?? "");
      setAccentColor(data.accentColor);
      setAllowSignUp(data.allowSignUp);
      setAllowGoogleAuth(data.allowGoogleAuth);
      setAllowEmailPassword(data.allowEmailPassword);
      setCustomFields(data.customFields ?? []);
      setAvailableRoles(data.availableRoles ?? []);
      setDefaultRole(data.defaultRole ?? "member");
    } catch {
      toast.error("Gagal memuat detail aplikasi klien.");
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  const loadApp = React.useCallback(async () => {
    setLoading(true);
    await fetchApp();
  }, [fetchApp]);

  React.useEffect(() => {
    let active = true;
    fetch(`/api/admin/apps/${encodeURIComponent(clientId)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const json = (await res.json()) as { app: AppDetail };
        if (!active) return;
        const data = json.app;
        setApp(data);
        setName(data.name);
        setSlug(data.slug);
        setRedirectUrisText(data.redirectUris.join("\n"));
        setPostLogoutText(data.postLogoutRedirectUris.join("\n"));
        setSkipConsent(data.skipConsent);
        setDisabled(data.disabled);
        setTagline(data.tagline ?? "");
        setLogoUrl(data.logoUrl ?? "");
        setAccentColor(data.accentColor);
        setAllowSignUp(data.allowSignUp);
        setAllowGoogleAuth(data.allowGoogleAuth);
        setAllowEmailPassword(data.allowEmailPassword);
        setCustomFields(data.customFields ?? []);
        setAvailableRoles(data.availableRoles ?? []);
        setDefaultRole(data.defaultRole ?? "member");
      })
      .catch(() => {
        if (active) toast.error("Gagal memuat detail aplikasi klien.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [clientId]);

  const savePatch = async (payload: Record<string, unknown>, message: string) => {
    setSaving(true);
    try {
      const res = await fetch(
        `/api/admin/apps/${encodeURIComponent(clientId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(json.error || "Gagal menyimpan perubahan.");
        return;
      }
      toast.success(message);
      void loadApp();
    } catch {
      toast.error("Terjadi kesalahan saat menyimpan perubahan.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    const uris = redirectUrisText
      .split(/\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);
    const logoutUris = postLogoutText
      .split(/\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (uris.length === 0) {
      toast.error("Minimal satu Redirect URI wajib diisi.");
      return;
    }

    await savePatch(
      {
        name: name.trim(),
        slug: slug.trim(),
        redirectUris: uris,
        postLogoutRedirectUris: logoutUris,
        skipConsent,
        disabled,
      },
      "Pengaturan OAuth & Umum disimpan!",
    );
  };

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    await savePatch(
      {
        tagline: tagline.trim() || null,
        logoUrl: logoUrl.trim() || null,
        accentColor: normalizeAccentColor(accentColor),
        allowSignUp,
        allowGoogleAuth,
        allowEmailPassword,
      },
      "Branding & metode masuk disimpan!",
    );
  };

  const handleSaveFormBuilder = async () => {
    await savePatch(
      { customFields },
      "Skema formulir pendaftaran dinamis disimpan!",
    );
  };

  const handleAddRole = () => {
    const key = sanitizeFieldKey(newRoleKey || newRoleLabel).replace(/_/g, "-");
    if (!key || !newRoleLabel.trim()) {
      toast.error("Key dan label role wajib diisi.");
      return;
    }
    if (availableRoles.some((r) => r.key === key)) {
      toast.error(`Role dengan key "${key}" sudah ada.`);
      return;
    }
    setAvailableRoles((prev) => [
      ...prev,
      {
        key,
        label: newRoleLabel.trim(),
        description: newRoleDesc.trim() || undefined,
      },
    ]);
    setNewRoleKey("");
    setNewRoleLabel("");
    setNewRoleDesc("");
  };

  const handleRemoveRole = (key: string) => {
    if (availableRoles.length <= 1) {
      toast.error("Aplikasi minimal harus memiliki 1 role.");
      return;
    }
    const next = availableRoles.filter((r) => r.key !== key);
    setAvailableRoles(next);
    if (defaultRole === key && next[0]) {
      setDefaultRole(next[0].key);
    }
  };

  const handleSaveRoles = async () => {
    await savePatch(
      { availableRoles, defaultRole },
      "Daftar role (RBAC) aplikasi disimpan!",
    );
  };

  const handleRotateSecret = async () => {
    if (
      !confirm(
        "Rotasi secret akan langsung menonaktifkan secret lama pada aplikasi klien Anda. Lanjutkan?",
      )
    ) {
      return;
    }
    setRotating(true);
    try {
      const res = await fetch(
        `/api/admin/apps/${encodeURIComponent(clientId)}/rotate-secret`,
        { method: "POST" },
      );
      const json = (await res.json()) as {
        clientSecret?: string;
        error?: string;
      };
      if (!res.ok || !json.clientSecret) {
        toast.error(json.error || "Gagal merotasi client secret.");
        return;
      }
      setRotatedSecret(json.clientSecret);
      toast.success("Client secret baru berhasil dibuat!");
    } catch {
      toast.error("Terjadi kesalahan saat merotasi secret.");
    } finally {
      setRotating(false);
    }
  };

  const handleDeleteApp = async () => {
    if (
      !confirm(
        `Hapus permanen aplikasi "${app?.name}" beserta profil dan role penggunanya? Tindakan ini tidak dapat dibatalkan.`,
      )
    ) {
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/admin/apps/${encodeURIComponent(clientId)}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        toast.error("Gagal menghapus aplikasi.");
        return;
      }
      toast.success("Aplikasi telah dihapus.");
      router.push("/admin/apps");
    } catch {
      toast.error("Terjadi kesalahan saat menghapus aplikasi.");
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Memuat detail aplikasi...
      </div>
    );
  }

  if (!app) {
    return (
      <div className="flex flex-col items-center py-16 text-center">
        <KodeLokalMascot mood="huh" size={96} className="mb-3" />
        <p className="text-base font-semibold">Aplikasi tidak ditemukan</p>
        <Link href="/admin/apps" className="mt-4">
          <Button variant="outline">Kembali ke Daftar Aplikasi</Button>
        </Link>
      </div>
    );
  }

  const normalizedAccent = normalizeAccentColor(accentColor);
  const previewFg = getContrastForeground(normalizedAccent);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <Link
            href="/admin/apps"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Semua Aplikasi Klien
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight">{app.name}</h1>
            <Badge variant={app.isPublicClient ? "secondary" : "default"}>
              {app.isPublicClient ? "Public PKCE" : "Confidential"}
            </Badge>
            {app.disabled ? (
              <Badge variant="destructive">Nonaktif</Badge>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            {app.stats.users} pengguna • {app.stats.profiles} profil kustom •{" "}
            {app.stats.consents} otorisasi aktif
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2">
          <span className="text-xs text-muted-foreground">Client ID:</span>
          <code className="text-xs font-semibold">{app.clientId}</code>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => {
              void navigator.clipboard.writeText(app.clientId);
              setCopiedId(true);
              toast.success("Client ID disalin!");
              setTimeout(() => setCopiedId(false), 1600);
            }}
          >
            {copiedId ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>
      </div>

      {/* 5 Tabs */}
      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">
            <Settings className="h-4 w-4" />
            Umum & OAuth
          </TabsTrigger>
          <TabsTrigger value="branding">
            <Palette className="h-4 w-4" />
            Branding & Login
          </TabsTrigger>
          <TabsTrigger value="form-builder">
            <FormInput className="h-4 w-4" />
            Form Builder ({customFields.length})
          </TabsTrigger>
          <TabsTrigger value="roles">
            <Shield className="h-4 w-4" />
            Roles (RBAC)
          </TabsTrigger>
          <TabsTrigger value="guide">
            <BookOpen className="h-4 w-4" />
            Panduan Integrasi
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: General & OAuth */}
        <TabsContent value="general" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Konfigurasi OAuth 2.1 / OIDC</CardTitle>
              <CardDescription>
                Atur identitas aplikasi dan daftar Redirect URI yang diizinkan
                menerima authorization code.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveGeneral} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="det-name">Nama Aplikasi</Label>
                    <Input
                      id="det-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="det-slug">Slug URL</Label>
                    <Input
                      id="det-slug"
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="det-uris">
                    Redirect URIs (1 URL per baris)
                  </Label>
                  <Textarea
                    id="det-uris"
                    rows={3}
                    value={redirectUrisText}
                    onChange={(e) => setRedirectUrisText(e.target.value)}
                    required
                  />
                  <p className="text-xs text-muted-foreground">
                    Gunakan <code>http://localhost:...</code> untuk lokal (bukan{" "}
                    <code>https://localhost</code>), atau{" "}
                    <code>https://...</code> untuk produksi.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="det-logout-uris">
                    Post-Logout Redirect URIs (Opsional, 1 per baris)
                  </Label>
                  <Textarea
                    id="det-logout-uris"
                    rows={2}
                    value={postLogoutText}
                    onChange={(e) => setPostLogoutText(e.target.value)}
                  />
                </div>

                <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium">
                        Lewati Layar Persetujuan (Skip Consent)
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Langsung teruskan user kembali ke aplikasi tanpa konfirmasi
                        izin scope.
                      </p>
                    </div>
                    <Switch
                      checked={skipConsent}
                      onCheckedChange={setSkipConsent}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
                    <div>
                      <p className="text-sm font-medium">
                        Nonaktifkan Aplikasi Sementara
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Menolak seluruh permintaan login baru untuk aplikasi ini.
                      </p>
                    </div>
                    <Switch checked={disabled} onCheckedChange={setDisabled} />
                  </div>
                </div>

                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Simpan Pengaturan Umum
                </Button>
              </form>
            </CardContent>
          </Card>

          {!app.isPublicClient ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-[var(--brand-accent)]" />
                  Client Secret
                </CardTitle>
                <CardDescription>
                  Jika secret bocor atau hilang, buat secret baru di sini.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleRotateSecret}
                  disabled={rotating}
                >
                  {rotating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  Putar / Buat Client Secret Baru
                </Button>
              </CardContent>
            </Card>
          ) : null}

          <Card className="border-red-500/30">
            <CardHeader>
              <CardTitle className="text-base text-red-600 dark:text-red-400">
                Zona Berbahaya
              </CardTitle>
              <CardDescription>
                Menghapus aplikasi akan menghapus seluruh izin akses dan data
                profil/role khusus aplikasi ini.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                type="button"
                variant="destructive"
                onClick={handleDeleteApp}
                disabled={deleting}
              >
                {deleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                Hapus Aplikasi Permanen
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Dynamic Branding + Live Preview */}
        <TabsContent value="branding">
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>Tampilan Halaman Masuk & Daftar</CardTitle>
                <CardDescription>
                  Sesuaikan logo, tagline, warna aksen, dan metode login yang
                  ditampilkan saat user masuk ke {app.name}.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveBranding} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="br-logo">URL Logo Aplikasi (Opsional)</Label>
                    <Input
                      id="br-logo"
                      type="url"
                      placeholder="https://app-anda.com/logo.png"
                      value={logoUrl}
                      onChange={(e) => setLogoUrl(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="br-tagline">Tagline Singkat</Label>
                    <Input
                      id="br-tagline"
                      placeholder="Portal layanan digital terintegrasi"
                      value={tagline}
                      onChange={(e) => setTagline(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Warna Aksen Utama</Label>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="color"
                        value={normalizedAccent}
                        onChange={(e) => setAccentColor(e.target.value)}
                        className="h-10 w-12 cursor-pointer rounded-lg border border-input bg-card p-1"
                      />
                      <Input
                        value={accentColor}
                        onChange={(e) => setAccentColor(e.target.value)}
                        className="w-28 font-mono text-xs"
                      />
                      {COLOR_PRESETS.map((preset) => (
                        <button
                          key={preset.hex}
                          type="button"
                          onClick={() => setAccentColor(preset.hex)}
                          title={preset.label}
                          className="h-7 w-7 rounded-full border border-border transition-transform hover:scale-110"
                          style={{ backgroundColor: preset.hex }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium">
                          Izinkan Login / Daftar dengan Google
                        </p>
                      </div>
                      <Switch
                        checked={allowGoogleAuth}
                        onCheckedChange={setAllowGoogleAuth}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
                      <div>
                        <p className="text-sm font-medium">
                          Izinkan Login dengan Email & Kata Sandi
                        </p>
                      </div>
                      <Switch
                        checked={allowEmailPassword}
                        onCheckedChange={setAllowEmailPassword}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-4 border-t border-border pt-3">
                      <div>
                        <p className="text-sm font-medium">
                          Buka Pendaftaran Pengguna Baru (Sign Up)
                        </p>
                      </div>
                      <Switch
                        checked={allowSignUp}
                        onCheckedChange={setAllowSignUp}
                      />
                    </div>
                  </div>

                  <Button type="submit" disabled={saving}>
                    {saving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    Simpan Branding
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* Live Login Card Mini Preview */}
            <div className="lg:col-span-5">
              <Card className="sticky top-6 overflow-hidden">
                <div
                  className="h-1.5 w-full"
                  style={{ backgroundColor: normalizedAccent }}
                />
                <CardHeader className="pb-3">
                  <CardDescription className="text-xs uppercase tracking-wider">
                    Pratinjau Kartu Login
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="mb-2 flex items-center gap-2.5">
                        {logoUrl ? (
                          <img
                            src={logoUrl}
                            alt="Preview logo"
                            className="h-9 w-9 rounded-lg border border-border object-contain p-0.5"
                          />
                        ) : (
                          <div
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-xs font-bold"
                            style={{
                              backgroundColor: normalizedAccent,
                              color: previewFg,
                            }}
                          >
                            {name.slice(0, 2).toUpperCase() || "KL"}
                          </div>
                        )}
                        <div>
                          <p className="text-sm font-bold">{name}</p>
                          {tagline ? (
                            <p className="text-[11px] text-muted-foreground">
                              {tagline}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <p className="text-base font-bold">Masuk ke {name}</p>
                    </div>
                    <KodeLokalMascot mood="hello" size={56} />
                  </div>

                  {allowGoogleAuth ? (
                    <div className="rounded-lg border border-border bg-background py-2 text-center text-xs font-medium">
                      Masuk dengan Google
                    </div>
                  ) : null}

                  {allowEmailPassword ? (
                    <div className="space-y-2">
                      <div className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs leading-8 text-muted-foreground">
                        nama@domain.com
                      </div>
                      <div
                        className="rounded-lg py-2 text-center text-xs font-semibold"
                        style={{
                          backgroundColor: normalizedAccent,
                          color: previewFg,
                        }}
                      >
                        Masuk
                      </div>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Tab 3: Form Builder */}
        <TabsContent value="form-builder" className="space-y-6">
          <FormBuilder fields={customFields} onChange={setCustomFields} />
          <div className="flex justify-end border-t border-border pt-4">
            <Button
              type="button"
              onClick={handleSaveFormBuilder}
              disabled={saving}
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Simpan Skema Form Kustom
            </Button>
          </div>
        </TabsContent>

        {/* Tab 4: Roles (RBAC) */}
        <TabsContent value="roles">
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>Daftar Role Aplikasi ({availableRoles.length})</CardTitle>
                <CardDescription>
                  Role ini akan dikirim dalam claim <code>app_role</code> pada
                  ID Token & UserInfo khusus untuk aplikasi{" "}
                  <strong>{app.name}</strong>.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2.5">
                  {availableRoles.map((r) => (
                    <div
                      key={r.key}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border p-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold">
                            {r.label}
                          </span>
                          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
                            {r.key}
                          </code>
                          {defaultRole === r.key ? (
                            <Badge variant="success">Default Pendaftar</Badge>
                          ) : null}
                        </div>
                        {r.description ? (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {r.description}
                          </p>
                        ) : null}
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-red-500"
                        onClick={() => handleRemoveRole(r.key)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>

                <div className="space-y-2 pt-2">
                  <Label htmlFor="def-role">
                    Role Bawaan untuk Pengguna Baru
                  </Label>
                  <Select
                    id="def-role"
                    value={defaultRole}
                    onChange={(e) => setDefaultRole(e.target.value)}
                  >
                    {availableRoles.map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.label} ({r.key})
                      </option>
                    ))}
                  </Select>
                </div>

                <Button
                  type="button"
                  onClick={handleSaveRoles}
                  disabled={saving}
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Simpan Konfigurasi Role
                </Button>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle className="text-base">Tambah Role Baru</CardTitle>
                <CardDescription>
                  Contoh: <code>editor</code>, <code>kasir</code>,{" "}
                  <code>mahasiswa</code>, atau <code>mentor</code>.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="nr-label">Nama Role</Label>
                  <Input
                    id="nr-label"
                    placeholder="Mis. Editor Konten"
                    value={newRoleLabel}
                    onChange={(e) => {
                      setNewRoleLabel(e.target.value);
                      if (!newRoleKey) {
                        setNewRoleKey(
                          sanitizeFieldKey(e.target.value).replace(/_/g, "-"),
                        );
                      }
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="nr-key">Key Role</Label>
                  <Input
                    id="nr-key"
                    placeholder="editor-konten"
                    value={newRoleKey}
                    onChange={(e) => setNewRoleKey(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="nr-desc">Deskripsi (Opsional)</Label>
                  <Input
                    id="nr-desc"
                    placeholder="Dapat membuat & mengedit artikel"
                    value={newRoleDesc}
                    onChange={(e) => setNewRoleDesc(e.target.value)}
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={handleAddRole}
                >
                  <Plus className="h-4 w-4" />
                  Tambahkan ke Daftar
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab 5: Integration Guide */}
        <TabsContent value="guide">
          <IntegrationGuide
            clientId={app.clientId}
            appName={app.name}
            redirectUris={app.redirectUris}
            postLogoutRedirectUris={app.postLogoutRedirectUris}
            isPublicClient={app.isPublicClient}
            defaultRole={defaultRole}
            availableRoles={availableRoles}
            customFields={customFields}
          />
        </TabsContent>
      </Tabs>

      {/* Modal Rotated Secret */}
      <Dialog
        open={Boolean(rotatedSecret)}
        onOpenChange={(open) => {
          if (!open) setRotatedSecret(null);
        }}
      >
        <DialogContent onClose={() => setRotatedSecret(null)}>
          <DialogHeader>
            <DialogTitle>Client Secret Baru</DialogTitle>
            <DialogDescription>
              Segera perbarui secret di aplikasi klien Anda. Secret lama sudah
              tidak berlaku.
            </DialogDescription>
          </DialogHeader>
          {rotatedSecret ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={rotatedSecret}
                  className="font-mono text-xs"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => {
                    void navigator.clipboard.writeText(rotatedSecret);
                    toast.success("Client Secret baru disalin!");
                  }}
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Secret ini hanya ditampilkan satu kali setelah rotasi.
                </span>
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button onClick={() => setRotatedSecret(null)}>Tutup</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
