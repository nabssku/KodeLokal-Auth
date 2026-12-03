"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import type { ClientPublicConfig } from "@/lib/custom-fields";

interface ClientBrandingState {
  clientId: string | null;
  client: ClientPublicConfig | null;
  googleEnabled: boolean;
  githubEnabled: boolean;
  isOAuthFlow: boolean;
  queryString: string;
  loading: boolean;
  error: string | null;
}

export function useClientBranding(): ClientBrandingState {
  const searchParams = useSearchParams();
  const clientId = searchParams.get("client_id");
  const sig = searchParams.get("sig");
  const rawQuery = searchParams.toString();
  const queryString = rawQuery ? `?${rawQuery}` : "";
  const isOAuthFlow = Boolean(clientId && sig);

  const [state, setState] = React.useState<{
    client: ClientPublicConfig | null;
    googleEnabled: boolean;
    githubEnabled: boolean;
    loading: boolean;
    error: string | null;
  }>({
    client: null,
    googleEnabled: false,
    githubEnabled: false,
    loading: true,
    error: null,
  });

  React.useEffect(() => {
    let active = true;
    const url = clientId
      ? `/api/sso/client-config?client_id=${encodeURIComponent(clientId)}`
      : "/api/sso/client-config";

    fetch(url)
      .then(async (res) => {
        const json = (await res.json()) as {
          client?: ClientPublicConfig | null;
          googleEnabled?: boolean;
          githubEnabled?: boolean;
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setState({
            client: null,
            googleEnabled: false,
            githubEnabled: false,
            loading: false,
            error: json.error || "Gagal memuat konfigurasi aplikasi.",
          });
          return;
        }
        setState({
          client: json.client ?? null,
          googleEnabled: Boolean(json.googleEnabled),
          githubEnabled: Boolean(json.githubEnabled),
          loading: false,
          error: null,
        });
      })
      .catch(() => {
        if (!active) return;
        setState({
          client: null,
          googleEnabled: false,
          githubEnabled: false,
          loading: false,
          error: "Terjadi kesalahan jaringan saat memuat konfigurasi.",
        });
      });

    return () => {
      active = false;
    };
  }, [clientId]);

  return {
    clientId,
    client: state.client,
    googleEnabled: state.googleEnabled,
    githubEnabled: state.githubEnabled,
    isOAuthFlow,
    queryString,
    loading: state.loading,
    error: state.error,
  };
}
