"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, type FieldValues } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AppWindow,
  CheckCircle2,
  KeyRound,
  Laptop,
  Loader2,
  LogOut,
  Save,
  Shield,
  ShieldAlert,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { toast } from "sonner";
import { TwoFactorSettingsCard } from "@/components/account/two-factor-settings-card";
import { DynamicFieldRenderer } from "@/components/auth/dynamic-field-renderer";
import {
  KodeLokalLogo,
  KodeLokalMascot,
} from "@/components/brand/kodelokal-brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Avatar } from "@/components/ui/avatar";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { authClient } from "@/lib/auth-client";
import {
  buildDynamicZodSchema,
  type CustomFieldDefinition,
} from "@/lib/custom-fields";

interface AccountAppItem {
  clientId: string;
  name: string;
  tagline: string | null;
  logoUrl: string | null;
  accentColor: string;
  role: string;
  customFields: CustomFieldDefinition[];
  profileData: Record<string, string | number | boolean>;
  hasConsent: boolean;
  scopes: string[];
  consentedAt: string | null;
}

interface SessionItem {
  id: string;
  token: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt: string | Date;
  expiresAt: string | Date;
}

function AppProfileEditorCard({
  app,
  onSaved,
}: {
  app: AccountAppItem;
  onSaved: () => void;
}) {
  const editableFields = React.useMemo(
    () => app.customFields.filter((f) => f.editableByUser),
    [app.customFields],
  );
  const readOnlyFields = React.useMemo(
    () => app.customFields.filter((f) => !f.editableByUser),
    [app.customFields],
  );
  const schema = React.useMemo(
    () => buildDynamicZodSchema(editableFields),
    [editableFields],
  );
  const [saving, setSaving] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FieldValues>({
    resolver: zodResolver(schema),
    defaultValues: app.profileData,
  });

  const onSubmit = async (values: FieldValues) => {
    setSaving(true);
    try {
      const res = await fetch("/api/sso/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: app.clientId,
          data: values,
          mode: "account_edit",
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(json.error || "Gagal menyimpan profil aplikasi.");
        return;
      }
      toast.success(`Profil untuk ${app.name} diperbarui.`);
      onSaved();
    } catch {
      toast.error("Terjadi kesalahan saat menyimpan profil.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0">
        <div className="flex items-center gap-3">
          {app.logoUrl ? (
            <img
              src={app.logoUrl}
              alt={app.name}
              className="h-10 w-10 rounded-xl border border-border object-contain p-1"
            />
          ) : (
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold text-white"
              style={{ backgroundColor: app.accentColor }}
            >
              {app.name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <CardTitle className="text-base">{app.name}</CardTitle>
            {app.tagline ? (
              <CardDescription>{app.tagline}</CardDescription>
            ) : null}
          </div>
        </div>
        <Badge variant="default">Role: {app.role}</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        {app.customFields.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Aplikasi ini tidak memiliki field profil tambahan.
          </p>
        ) : (
          <>
            {readOnlyFields.length > 0 ? (
              <div className="grid gap-3 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-2">
                {readOnlyFields.map((field) => (
                  <div key={field.id}>
                    <p className="text-xs text-muted-foreground">
                      {field.label} (Hanya baca)
                    </p>
                    <p className="text-sm font-medium">
                      {String(app.profileData[field.key] ?? "—")}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}

            {editableFields.length > 0 ? (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <DynamicFieldRenderer
                  fields={editableFields}
                  register={register}
                  errors={errors}
                />
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  <span>Simpan Perubahan</span>
                </Button>
              </form>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default function AccountPage() {
  const router = useRouter();
  const { data: sessionData, refetch } = authClient.useSession();
  const user = sessionData?.user as
    | (typeof sessionData extends null | undefined
        ? never
        : NonNullable<typeof sessionData>["user"] & { role?: string | null })
    | undefined;
  const currentSessionId = sessionData?.session?.id;

  const [nameDraft, setName] = React.useState<string | null>(null);
  const [imageDraft, setImage] = React.useState<string | null>(null);
  const name = nameDraft ?? user?.name ?? "";
  const image = imageDraft ?? user?.image ?? "";
  const [savingProfile, setSavingProfile] = React.useState(false);

  const [apps, setApps] = React.useState<AccountAppItem[]>([]);
  const [providers, setProviders] = React.useState<string[]>([]);
  const [hasPasswordAccount, setHasPasswordAccount] = React.useState(true);
  const [appsLoading, setAppsLoading] = React.useState(true);

  const [sessions, setSessions] = React.useState<SessionItem[]>([]);
  const [sessionsLoading, setSessionsLoading] = React.useState(true);

  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [changingPassword, setChangingPassword] = React.useState(false);

  const fetchAccountData = React.useCallback(async () => {
    try {
      const [appsRes, sessRes] = await Promise.all([
        fetch("/api/account/apps"),
        authClient.listSessions(),
      ]);
      if (appsRes.ok) {
        const json = (await appsRes.json()) as {
          apps: AccountAppItem[];
          providers: string[];
          hasPasswordAccount: boolean;
        };
        setApps(json.apps ?? []);
        setProviders(json.providers ?? []);
        setHasPasswordAccount(Boolean(json.hasPasswordAccount));
      }
      if (sessRes.data) {
        setSessions(sessRes.data as SessionItem[]);
      }
    } catch {
      toast.error("Gagal memuat data portal akun.");
    } finally {
      setAppsLoading(false);
      setSessionsLoading(false);
    }
  }, []);

  const loadAccountData = React.useCallback(async () => {
    setAppsLoading(true);
    setSessionsLoading(true);
    await fetchAccountData();
  }, [fetchAccountData]);

  React.useEffect(() => {
    let active = true;
    Promise.all([fetch("/api/account/apps"), authClient.listSessions()])
      .then(async ([appsRes, sessRes]) => {
        if (!active) return;
        if (appsRes.ok) {
          const json = (await appsRes.json()) as {
            apps: AccountAppItem[];
            providers: string[];
            hasPasswordAccount: boolean;
          };
          if (!active) return;
          setApps(json.apps ?? []);
          setProviders(json.providers ?? []);
          setHasPasswordAccount(Boolean(json.hasPasswordAccount));
        }
        if (sessRes.data && active) {
          setSessions(sessRes.data as SessionItem[]);
        }
      })
      .catch(() => {
        if (active) toast.error("Gagal memuat data portal akun.");
      })
      .finally(() => {
        if (active) {
          setAppsLoading(false);
          setSessionsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSavingProfile(true);
    try {
      const res = await authClient.updateUser({
        name: name.trim(),
        image: image.trim() || undefined,
      });
      if (res.error) {
        toast.error(res.error.message || "Gagal memperbarui profil.");
        return;
      }
      toast.success("Profil umum diperbarui.");
      refetch();
    } catch {
      toast.error("Terjadi kesalahan saat memperbarui profil.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("Kata sandi baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    setChangingPassword(true);
    try {
      if (hasPasswordAccount) {
        const res = await authClient.changePassword({
          currentPassword,
          newPassword,
          revokeOtherSessions: false,
        });
        if (res.error) {
          toast.error(res.error.message || "Gagal mengganti kata sandi.");
          return;
        }
      } else {
        const res = await fetch("/api/account/set-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ newPassword }),
        });
        const json = (await res.json()) as { error?: string };
        if (!res.ok) {
          toast.error(json.error || "Gagal menambahkan kata sandi.");
          return;
        }
      }

      toast.success("Kata sandi berhasil disimpan!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      void loadAccountData();
    } catch {
      toast.error("Terjadi kesalahan saat menyimpan kata sandi.");
    } finally {
      setChangingPassword(false);
    }
  };

  const handleRevokeSession = async (token: string) => {
    try {
      const res = await authClient.revokeSession({ token });
      if (res.error) {
        toast.error(res.error.message || "Gagal mencabut sesi.");
        return;
      }
      toast.success("Sesi berhasil dicabut.");
      void loadAccountData();
    } catch {
      toast.error("Gagal mencabut sesi.");
    }
  };

  const handleRevokeOtherSessions = async () => {
    try {
      const res = await authClient.revokeOtherSessions();
      if (res.error) {
        toast.error(res.error.message || "Gagal mencabut sesi lainnya.");
        return;
      }
      toast.success("Semua sesi perangkat lain telah dikeluarkan.");
      void loadAccountData();
    } catch {
      toast.error("Gagal mengeluarkan sesi lainnya.");
    }
  };

  const handleRevokeAppConsent = async (clientId: string, appName: string) => {
    try {
      const res = await fetch(
        `/api/account/apps?client_id=${encodeURIComponent(clientId)}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        toast.error("Gagal memutus akses aplikasi.");
        return;
      }
      toast.success(`Akses untuk ${appName} telah dicabut.`);
      void loadAccountData();
    } catch {
      toast.error("Terjadi kesalahan saat mencabut akses.");
    }
  };

  const handleSignOut = async () => {
    await authClient.signOut();
    router.push("/sign-in");
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/account">
            <KodeLokalLogo size="sm" />
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            {user?.role === "admin" ? (
              <Link href="/admin">
                <Button variant="secondary" size="sm">
                  <Shield className="h-4 w-4" />
                  <span>Admin Panel</span>
                </Button>
              </Link>
            ) : null}
            <ThemeToggle />
            <Button variant="outline" size="sm" onClick={handleSignOut}>
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Keluar</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {/* Welcome Banner */}
        <div className="mb-8 flex flex-col justify-between gap-4 rounded-2xl border border-border/90 bg-gradient-to-br from-[var(--brand-accent)]/10 via-card to-card p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-8px_rgba(15,23,42,0.06)] dark:shadow-none sm:flex-row sm:items-center sm:p-7">
          <div className="flex items-center gap-4">
            <Avatar
              src={user?.image}
              name={user?.name}
              className="h-14 w-14 text-base"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight">
                  {user?.name || "Portal Akun"}
                </h1>
                {user?.emailVerified ? (
                  <Badge variant="success">
                    <CheckCircle2 className="h-3 w-3" />
                    Email Terverifikasi
                  </Badge>
                ) : (
                  <Badge variant="warning">
                    <ShieldAlert className="h-3 w-3" />
                    Belum Verifikasi Email
                  </Badge>
                )}
                {user?.role === "admin" ? (
                  <Badge variant="default">Super Admin</Badge>
                ) : null}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {user?.email} — Kelola identitas SSO, profil tiap aplikasi, dan
                keamanan akun Anda.
              </p>
            </div>
          </div>
          <KodeLokalMascot
            mood="top"
            size={76}
            className="hidden sm:block shrink-0"
          />
        </div>

        <Tabs defaultValue="general">
          <TabsList className="w-full justify-start">
            <TabsTrigger value="general">
              <UserIcon className="h-4 w-4" />
              Profil Umum
            </TabsTrigger>
            <TabsTrigger value="app-profiles">
              <AppWindow className="h-4 w-4" />
              Profil per Aplikasi ({apps.length})
            </TabsTrigger>
            <TabsTrigger value="security">
              <KeyRound className="h-4 w-4" />
              Keamanan
            </TabsTrigger>
            <TabsTrigger value="sessions">
              <Laptop className="h-4 w-4" />
              Sesi Aktif ({sessions.length})
            </TabsTrigger>
            <TabsTrigger value="connected">
              <Shield className="h-4 w-4" />
              Aplikasi Terhubung
            </TabsTrigger>
          </TabsList>

          {/* Tab 1: General Profile */}
          <TabsContent value="general">
            <Card>
              <CardHeader>
                <CardTitle>Informasi Identitas Utama</CardTitle>
                <CardDescription>
                  Perubahan nama atau avatar akan ikut diperbarui untuk seluruh
                  aplikasi yang terhubung melalui KodeLokal SSO.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handleUpdateProfile}
                  className="max-w-lg space-y-4"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="acc-email">Alamat Email</Label>
                    <Input
                      id="acc-email"
                      value={user?.email || ""}
                      disabled
                      className="bg-muted/50"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="acc-name">Nama Lengkap</Label>
                    <Input
                      id="acc-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="acc-image">URL Foto Profil (Opsional)</Label>
                    <Input
                      id="acc-image"
                      type="url"
                      placeholder="https://..."
                      value={image}
                      onChange={(e) => setImage(e.target.value)}
                    />
                  </div>
                  <Button type="submit" disabled={savingProfile}>
                    {savingProfile ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    <span>Simpan Profil</span>
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab 2: Per-App Custom Profiles */}
          <TabsContent value="app-profiles">
            {appsLoading ? (
              <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Memuat profil aplikasi...
              </div>
            ) : apps.length === 0 ? (
              <Card className="p-8 text-center">
                <div className="mx-auto flex max-w-sm flex-col items-center">
                  <KodeLokalMascot mood="sleepy" size={96} className="mb-3" />
                  <h3 className="text-base font-semibold">
                    Belum Ada Profil Aplikasi
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Saat Anda login ke salah satu aplikasi klien menggunakan SSO
                    ini, data profil khusus aplikasi tersebut akan muncul di
                    sini.
                  </p>
                </div>
              </Card>
            ) : (
              <div className="space-y-4">
                {apps.map((app) => (
                  <AppProfileEditorCard
                    key={app.clientId}
                    app={app}
                    onSaved={() => void loadAccountData()}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          {/* Tab 3: Security & Password */}
          <TabsContent value="security">
            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>
                    {hasPasswordAccount
                      ? "Ganti Kata Sandi"
                      : "Buat Kata Sandi Akun"}
                  </CardTitle>
                  <CardDescription>
                    {hasPasswordAccount
                      ? "Perbarui kata sandi Anda secara berkala demi keamanan."
                      : "Anda masuk menggunakan Google. Tambahkan kata sandi agar bisa login lewat email juga."}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handlePasswordSubmit} className="space-y-4">
                    {hasPasswordAccount ? (
                      <div className="space-y-1.5">
                        <Label htmlFor="curr-pass">Kata Sandi Saat Ini</Label>
                        <Input
                          id="curr-pass"
                          type="password"
                          required
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                        />
                      </div>
                    ) : null}
                    <div className="space-y-1.5">
                      <Label htmlFor="new-pass">Kata Sandi Baru</Label>
                      <Input
                        id="new-pass"
                        type="password"
                        required
                        minLength={8}
                        placeholder="Min. 8 karakter"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="conf-pass">Konfirmasi Kata Sandi</Label>
                      <Input
                        id="conf-pass"
                        type="password"
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                      />
                    </div>
                    <Button type="submit" disabled={changingPassword}>
                      {changingPassword ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <KeyRound className="h-4 w-4" />
                      )}
                      <span>
                        {hasPasswordAccount
                          ? "Perbarui Kata Sandi"
                          : "Simpan Kata Sandi"}
                      </span>
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Metode Masuk Terhubung</CardTitle>
                  <CardDescription>
                    Provider autentikasi yang tertaut ke akun KodeLokal Anda.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between rounded-xl border border-border p-3.5">
                    <div>
                      <p className="text-sm font-medium">Email & Kata Sandi</p>
                      <p className="text-xs text-muted-foreground">
                        Login standar KodeLokal SSO
                      </p>
                    </div>
                    <Badge
                      variant={hasPasswordAccount ? "success" : "secondary"}
                    >
                      {hasPasswordAccount ? "Aktif" : "Belum Diatur"}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-border p-3.5">
                    <div>
                      <p className="text-sm font-medium">Google OAuth</p>
                      <p className="text-xs text-muted-foreground">
                        Masuk instan dengan akun Google
                      </p>
                    </div>
                    <Badge
                      variant={
                        providers.includes("google") ? "success" : "secondary"
                      }
                    >
                      {providers.includes("google")
                        ? "Terhubung"
                        : "Belum Terhubung"}
                    </Badge>
                  </div>
                </CardContent>
              </Card>

              <TwoFactorSettingsCard
                twoFactorEnabled={Boolean(
                  (user as { twoFactorEnabled?: boolean | null } | undefined)
                    ?.twoFactorEnabled,
                )}
                hasPasswordAccount={hasPasswordAccount}
                onChanged={() => {
                  void refetch();
                  void loadAccountData();
                }}
              />
            </div>
          </TabsContent>

          {/* Tab 4: Active Sessions */}
          <TabsContent value="sessions">
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 space-y-0">
                <div>
                  <CardTitle>Perangkat & Sesi Aktif</CardTitle>
                  <CardDescription>
                    Kelola sesi browser dan perangkat yang sedang masuk ke akun
                    SSO Anda.
                  </CardDescription>
                </div>
                {sessions.length > 1 ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleRevokeOtherSessions}
                  >
                    Keluarkan Semua Perangkat Lain
                  </Button>
                ) : null}
              </CardHeader>
              <CardContent>
                {sessionsLoading ? (
                  <div className="py-8 text-center text-sm text-muted-foreground">
                    Memuat daftar sesi...
                  </div>
                ) : sessions.length === 0 ? (
                  <div className="flex flex-col items-center py-8 text-center">
                    <KodeLokalMascot mood="sleepy" size={84} className="mb-2" />
                    <p className="text-sm text-muted-foreground">
                      Tidak ada sesi aktif lainnya.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {sessions.map((s) => {
                      const isCurrent = s.id === currentSessionId;
                      return (
                        <div
                          key={s.id}
                          className="flex flex-col justify-between gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2">
                              <Laptop className="h-4 w-4 text-muted-foreground shrink-0" />
                              <span className="truncate text-sm font-medium">
                                {s.userAgent || "Perangkat Browser"}
                              </span>
                              {isCurrent ? (
                                <Badge variant="success">Sesi Saat Ini</Badge>
                              ) : null}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              IP: {s.ipAddress || "Tidak diketahui"} • Masuk:{" "}
                              {new Date(s.createdAt).toLocaleString("id-ID")}
                            </p>
                          </div>
                          {!isCurrent ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleRevokeSession(s.token)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Cabut Sesi
                            </Button>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab 5: Connected Apps & Consent */}
          <TabsContent value="connected">
            <Card>
              <CardHeader>
                <CardTitle>Aplikasi Terhubung</CardTitle>
                <CardDescription>
                  Daftar aplikasi yang memiliki izin mengakses identitas SSO
                  Anda.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {appsLoading ? (
                  <div className="py-8 text-center text-sm text-muted-foreground">
                    Memuat aplikasi terhubung...
                  </div>
                ) : apps.length === 0 ? (
                  <div className="flex flex-col items-center py-8 text-center">
                    <KodeLokalMascot mood="sleepy" size={88} className="mb-2" />
                    <p className="text-sm font-medium">
                      Belum ada aplikasi yang terhubung
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Aplikasi web yang Anda masuki menggunakan KodeLokal SSO
                      akan muncul di sini.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {apps.map((app) => (
                      <div
                        key={app.clientId}
                        className="flex flex-col justify-between gap-4 rounded-xl border border-border p-4 sm:flex-row sm:items-center"
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white"
                            style={{ backgroundColor: app.accentColor }}
                          >
                            {app.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-semibold">
                                {app.name}
                              </p>
                              <Badge variant="default">Role: {app.role}</Badge>
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                              Scopes:{" "}
                              {app.scopes.length > 0
                                ? app.scopes.join(", ")
                                : "openid, profile, email"}
                            </p>
                          </div>
                        </div>
                        {app.hasConsent ? (
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() =>
                              handleRevokeAppConsent(app.clientId, app.name)
                            }
                          >
                            Putuskan Akses
                          </Button>
                        ) : (
                          <Badge variant="secondary">Profil Terdaftar</Badge>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
