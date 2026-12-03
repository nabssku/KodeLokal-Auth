"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, type FieldValues, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { DynamicFieldRenderer } from "@/components/auth/dynamic-field-renderer";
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
import { buildDynamicZodSchema } from "@/lib/custom-fields";

const baseSignUpSchema = z
  .object({
    name: z.string().trim().min(2, "Nama lengkap minimal 2 karakter"),
    email: z.string().trim().email("Alamat email tidak valid"),
    password: z.string().min(8, "Kata sandi minimal 8 karakter"),
    confirmPassword: z.string().min(1, "Konfirmasi kata sandi wajib diisi"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Konfirmasi kata sandi tidak cocok",
  });

function SignUpContent() {
  const router = useRouter();
  const {
    clientId,
    client,
    googleEnabled,
    githubEnabled,
    isOAuthFlow,
    queryString,
    loading,
    error,
  } = useClientBranding();

  const [submitting, setSubmitting] = React.useState(false);
  const [googleLoading, setGoogleLoading] = React.useState(false);
  const [githubLoading, setGithubLoading] = React.useState(false);
  const [turnstileToken, setTurnstileToken] = React.useState("");
  const [turnstileResetKey, setTurnstileResetKey] = React.useState(0);

  const signUpCustomFields = React.useMemo(
    () => (client?.customFields ?? []).filter((f) => f.showOnSignUp),
    [client],
  );

  const combinedSchema = React.useMemo(() => {
    if (signUpCustomFields.length === 0) return baseSignUpSchema;
    const customObj = buildDynamicZodSchema(signUpCustomFields);
    return baseSignUpSchema.and(z.object({ custom: customObj }));
  }, [signUpCustomFields]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FieldValues>({
    resolver: zodResolver(combinedSchema) as unknown as Resolver<FieldValues>,
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
      custom: {},
    },
  });

  const onSubmit = async (values: FieldValues) => {
    setSubmitting(true);
    try {
      const customData = (values.custom ?? {}) as Record<string, unknown>;
      if (clientId && signUpCustomFields.length > 0) {
        try {
          sessionStorage.setItem(
            `kodelokal_pending_profile:${clientId}`,
            JSON.stringify(customData),
          );
        } catch {
          // Ignore storage error
        }
      }

      if (isTurnstileEnabled && !turnstileToken) {
        toast.error(
          "Mohon selesaikan verifikasi keamanan Turnstile terlebih dahulu.",
        );
        return;
      }

      const trimmedEmail = String(values.email).trim();
      const res = await authClient.signUp.email({
        name: String(values.name).trim(),
        email: trimmedEmail,
        password: String(values.password),
        callbackURL: isOAuthFlow ? undefined : "/verify-email?verified=true",
        fetchOptions: turnstileToken
          ? { headers: { "x-captcha-response": turnstileToken } }
          : undefined,
      });

      if (res.error) {
        setTurnstileToken("");
        setTurnstileResetKey((k) => k + 1);
        toast.error(res.error.message || "Gagal mendaftarkan akun.");
        return;
      }

      const dataObj = res.data as {
        token?: string | null;
        redirect?: boolean;
        url?: string;
        user?: { emailVerified?: boolean };
      } | null;

      // Jika punya clientId & sesi sudah aktif (token ada), coba simpan profil kustom langsung
      if (
        clientId &&
        signUpCustomFields.length > 0 &&
        dataObj?.token &&
        !dataObj?.redirect
      ) {
        const profileRes = await fetch("/api/sso/profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId,
            data: customData,
            mode: "onboarding",
          }),
        });
        if (profileRes.ok) {
          try {
            sessionStorage.removeItem(`kodelokal_pending_profile:${clientId}`);
          } catch {
            // ignore
          }
        }
      }

      if (dataObj?.redirect && dataObj.url) {
        toast.success(
          "Akun berhasil dibuat! Tautan verifikasi telah dikirim ke email Anda.",
        );
        return;
      }

      if (dataObj?.user && dataObj.user.emailVerified === false) {
        toast.success(
          "Akun berhasil dibuat! Silakan cek kotak masuk email Anda untuk verifikasi.",
        );
        const verifyParams = new URLSearchParams(
          queryString.startsWith("?") ? queryString.slice(1) : queryString,
        );
        verifyParams.set("email", trimmedEmail);
        verifyParams.set("sent", "1");
        router.push(`/verify-email?${verifyParams.toString()}`);
        return;
      }

      toast.success("Pendaftaran berhasil! Mengalihkan...");
      if (isOAuthFlow) {
        router.push(`/sign-in${queryString}`);
      } else {
        router.push("/account");
        router.refresh();
      }
    } catch {
      toast.error("Terjadi kesalahan saat mendaftarkan akun.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setGoogleLoading(true);
    try {
      const res = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/account",
      });
      if (res.error) {
        toast.error(res.error.message || "Gagal mendaftar dengan Google.");
        setGoogleLoading(false);
      }
    } catch {
      toast.error("Terjadi kesalahan saat menghubungkan ke Google.");
      setGoogleLoading(false);
    }
  };

  const handleGithubSignUp = async () => {
    setGithubLoading(true);
    try {
      const res = await authClient.signIn.social({
        provider: "github",
        callbackURL: "/account",
      });
      if (res.error) {
        toast.error(res.error.message || "Gagal mendaftar dengan GitHub.");
        setGithubLoading(false);
      }
    } catch {
      toast.error("Terjadi kesalahan saat menghubungkan ke GitHub.");
      setGithubLoading(false);
    }
  };

  const allowSignUp = client ? client.allowSignUp : true;
  const allowEmail = client ? client.allowEmailPassword : true;

  return (
    <AuthShell
      title={client ? `Daftar ke ${client.name}` : "Buat Akun KodeLokal SSO"}
      description={
        client
          ? "Satu akun untuk masuk ke aplikasi ini dan seluruh layanan KodeLokal lainnya."
          : "Daftar sekali untuk mengakses berbagai web app dengan satu identitas."
      }
      client={client}
      mascotMood={error ? "huh" : "idea"}
      footer={
        <span>
          Sudah punya akun?{" "}
          <Link
            href={`/sign-in${queryString}`}
            className="font-semibold text-[var(--brand-accent)] hover:underline"
          >
            Masuk di sini
          </Link>
        </span>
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
          Memuat formulir pendaftaran...
        </div>
      ) : !allowSignUp ? (
        <div className="rounded-xl border border-border bg-muted/40 p-5 text-center text-sm text-muted-foreground">
          Pendaftaran pengguna baru saat ini ditutup oleh administrator{" "}
          <strong>{client?.name}</strong>.
        </div>
      ) : (
        <div className="space-y-5">
          {googleEnabled || githubEnabled ? (
            <div className="space-y-2">
              {googleEnabled ? (
                <GoogleAuthButton
                  onClick={handleGoogleSignUp}
                  loading={googleLoading}
                  label="Daftar dengan Google"
                />
              ) : null}
              {githubEnabled ? (
                <GitHubAuthButton
                  onClick={handleGithubSignUp}
                  loading={githubLoading}
                  label="Daftar dengan GitHub"
                />
              ) : null}
              {signUpCustomFields.length > 0 ? (
                <p className="text-center text-xs text-muted-foreground">
                  Setelah masuk dengan akun sosial, Anda akan diminta melengkapi
                  data khusus untuk <strong>{client?.name}</strong>.
                </p>
              ) : null}
            </div>
          ) : null}

          {(googleEnabled || githubEnabled) && allowEmail ? (
            <div className="relative flex items-center justify-center">
              <Separator />
              <span className="absolute bg-card px-2.5 text-xs uppercase tracking-wider text-muted-foreground">
                atau isi formulir
              </span>
            </div>
          ) : null}

          {allowEmail ? (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="name">
                  Nama Lengkap <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="name"
                  placeholder="Nama sesuai identitas"
                  autoComplete="name"
                  {...register("name")}
                />
                {errors.name?.message ? (
                  <p className="text-xs text-red-500">
                    {String(errors.name.message)}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="email">
                  Alamat Email <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="nama@domain.com"
                  autoComplete="email"
                  {...register("email")}
                />
                {errors.email?.message ? (
                  <p className="text-xs text-red-500">
                    {String(errors.email.message)}
                  </p>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="password">
                    Kata Sandi <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="Min. 8 karakter"
                    autoComplete="new-password"
                    {...register("password")}
                  />
                  {errors.password?.message ? (
                    <p className="text-xs text-red-500">
                      {String(errors.password.message)}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword">
                    Ulangi Sandi <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    placeholder="Ulangi kata sandi"
                    autoComplete="new-password"
                    {...register("confirmPassword")}
                  />
                  {errors.confirmPassword?.message ? (
                    <p className="text-xs text-red-500">
                      {String(errors.confirmPassword.message)}
                    </p>
                  ) : null}
                </div>
              </div>

              {signUpCustomFields.length > 0 ? (
                <div className="space-y-4 rounded-xl border border-border bg-muted/30 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Informasi Tambahan — {client?.name}
                  </p>
                  <DynamicFieldRenderer
                    fields={signUpCustomFields}
                    register={register}
                    errors={errors}
                    prefix="custom"
                  />
                </div>
              ) : null}

              <TurnstileWidget
                onToken={setTurnstileToken}
                resetKey={turnstileResetKey}
              />

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                <span>
                  {submitting ? "Mendaftarkan Akun..." : "Buat Akun & Lanjutkan"}
                </span>
              </Button>
            </form>
          ) : null}
        </div>
      )}
    </AuthShell>
  );
}

export default function SignUpPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Memuat halaman pendaftaran...
        </div>
      }
    >
      <SignUpContent />
    </React.Suspense>
  );
}
