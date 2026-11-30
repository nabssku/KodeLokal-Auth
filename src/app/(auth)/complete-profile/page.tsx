"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm, type FieldValues } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AuthShell } from "@/components/auth/auth-shell";
import { DynamicFieldRenderer } from "@/components/auth/dynamic-field-renderer";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useClientBranding } from "@/hooks/use-client-branding";
import { authClient } from "@/lib/auth-client";
import { buildDynamicZodSchema } from "@/lib/custom-fields";

function CompleteProfileContent() {
  const router = useRouter();
  const { clientId, client, isOAuthFlow, loading, error } = useClientBranding();
  const { data: sessionData, isPending: sessionLoading } =
    authClient.useSession();

  const [existingData, setExistingData] = React.useState<
    Record<string, unknown>
  >({});
  const [initializing, setInitializing] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);
  const autoTriedRef = React.useRef(false);

  const fields = React.useMemo(() => client?.customFields ?? [], [client]);
  const schema = React.useMemo(() => buildDynamicZodSchema(fields), [fields]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FieldValues>({
    resolver: zodResolver(schema),
    defaultValues: existingData,
  });

  const submitProfileAndContinue = React.useCallback(
    async (dataToSave: Record<string, unknown>, isAuto = false) => {
      if (!clientId) return false;
      setSubmitting(true);
      try {
        const res = await fetch("/api/sso/profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId,
            data: dataToSave,
            mode: "onboarding",
          }),
        });

        const json = (await res.json()) as { error?: string };
        if (!res.ok) {
          if (!isAuto) {
            toast.error(json.error || "Gagal menyimpan profil aplikasi.");
          }
          return false;
        }

        try {
          sessionStorage.removeItem(`kodelokal_pending_profile:${clientId}`);
        } catch {
          // ignore
        }

        if (isOAuthFlow) {
          const cont = await authClient.oauth2.continue({ postLogin: true });
          if (cont.error) {
            toast.error(
              cont.error.message || "Gagal melanjutkan sesi otorisasi.",
            );
            return false;
          }
          return true;
        }

        toast.success("Profil berhasil dilengkapi!");
        router.push("/account");
        return true;
      } catch {
        if (!isAuto) {
          toast.error("Terjadi kesalahan jaringan saat menyimpan profil.");
        }
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [clientId, isOAuthFlow, router],
  );

  React.useEffect(() => {
    if (sessionLoading || loading) return;
    if (!sessionData?.user) {
      router.replace("/sign-in");
      return;
    }

    let cancelled = false;
    (async () => {
      if (!clientId || !client) {
        if (!cancelled) setInitializing(false);
        return;
      }
      // 1. Cek apakah ada draft dari form /sign-up di sessionStorage
      let draft: Record<string, unknown> | null = null;
      try {
        const raw = sessionStorage.getItem(
          `kodelokal_pending_profile:${clientId}`,
        );
        if (raw) draft = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        draft = null;
      }

      if (draft && !autoTriedRef.current) {
        autoTriedRef.current = true;
        const parsed = schema.safeParse(draft);
        if (parsed.success) {
          const ok = await submitProfileAndContinue(parsed.data, true);
          if (ok) return;
        }
      }

      // 2. Muat data yang sudah tersimpan di DB (jika ada)
      try {
        const res = await fetch(
          `/api/sso/profile?client_id=${encodeURIComponent(clientId)}`,
        );
        const json = (await res.json()) as {
          profile?: { data?: Record<string, unknown> } | null;
        };
        if (!cancelled) {
          const merged = {
            ...(json.profile?.data ?? {}),
            ...(draft ?? {}),
          };
          setExistingData(merged);
          reset(merged);
        }
      } catch {
        // ignore
      } finally {
        if (!cancelled) setInitializing(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    client,
    clientId,
    loading,
    reset,
    router,
    schema,
    sessionData,
    sessionLoading,
    submitProfileAndContinue,
  ]);

  const onSubmit = async (values: FieldValues) => {
    await submitProfileAndContinue(values, false);
  };

  return (
    <AuthShell
      title={
        client
          ? `Lengkapi Profil untuk ${client.name}`
          : "Lengkapi Profil Aplikasi"
      }
      description="Aplikasi ini memerlukan beberapa informasi tambahan sebelum Anda dapat masuk."
      client={client}
      mascotMood={error ? "huh" : "idea"}
    >
      {error ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </div>
      ) : loading || sessionLoading || initializing ? (
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin text-[var(--brand-accent)]" />
          <span>Menyiapkan formulir profil Anda...</span>
        </div>
      ) : !clientId || !client ? (
        <div className="space-y-4 text-center text-sm text-muted-foreground">
          <p>Parameter aplikasi tidak ditemukan pada tautan ini.</p>
          <Button variant="outline" onClick={() => router.push("/account")}>
            Ke Portal Akun
          </Button>
        </div>
      ) : (
        <div className="space-y-5">
          {sessionData?.user ? (
            <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-3">
              <Avatar
                src={sessionData.user.image}
                name={sessionData.user.name}
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {sessionData.user.name}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {sessionData.user.email}
                </p>
              </div>
            </div>
          ) : null}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <DynamicFieldRenderer
              fields={fields}
              register={register}
              errors={errors}
            />

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
              <span>
                {submitting
                  ? "Menyimpan & Melanjutkan..."
                  : `Simpan & Lanjutkan ke ${client.name}`}
              </span>
            </Button>
          </form>
        </div>
      )}
    </AuthShell>
  );
}

export default function CompleteProfilePage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
          Memuat halaman lengkapi profil...
        </div>
      }
    >
      <CompleteProfileContent />
    </React.Suspense>
  );
}
