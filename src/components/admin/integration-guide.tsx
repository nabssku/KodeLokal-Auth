"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { KodeLokalMascot } from "@/components/brand/kodelokal-brand";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { CustomFieldDefinition } from "@/lib/custom-fields";

function CopyBox({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = React.useState(false);
  const copy = () => {
    void navigator.clipboard.writeText(value);
    setCopied(true);
    toast.success(`${label} disalin!`);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2">
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
        <p className="truncate font-mono text-xs text-foreground">{value}</p>
      </div>
      <Button type="button" variant="ghost" size="icon" onClick={copy}>
        {copied ? (
          <Check className="h-4 w-4 text-emerald-500" />
        ) : (
          <Copy className="h-4 w-4" />
        )}
      </Button>
    </div>
  );
}

const emptySubscribe = () => () => {};

export function IntegrationGuide({
  clientId,
  appName,
  redirectUri,
  isPublicClient,
  defaultRole,
  customFields,
}: {
  clientId: string;
  appName: string;
  redirectUri: string;
  isPublicClient: boolean;
  defaultRole: string;
  customFields: CustomFieldDefinition[];
}) {
  const origin = React.useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => "https://auth.domainanda.com",
  );

  const sampleProfile = React.useMemo(() => {
    const out: Record<string, string | number | boolean> = {};
    for (const f of customFields) {
      if (f.type === "checkbox") out[f.key] = true;
      else if (f.type === "number") out[f.key] = 2026;
      else if (f.type === "select")
        out[f.key] = f.options?.[0]?.value ?? "opsi_1";
      else if (f.type === "tel") out[f.key] = "081234567890";
      else out[f.key] = `contoh_${f.key}`;
    }
    return out;
  }, [customFields]);

  const nextAuthSnippet = `// auth.ts pada aplikasi klien Next.js (Auth.js v5 / NextAuth)
import NextAuth from "next-auth";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    {
      id: "kodelokal",
      name: "KodeLokal SSO",
      type: "oidc",
      issuer: "${origin}/api/auth",
      wellKnown: "${origin}/.well-known/openid-configuration",
      clientId: process.env.SSO_CLIENT_ID!, // "${clientId}"
      ${isPublicClient ? "// Public PKCE client tanpa clientSecret" : "clientSecret: process.env.SSO_CLIENT_SECRET!,"}
      authorization: { params: { scope: "openid profile email offline_access" } },
      profile(profile) {
        return {
          id: profile.sub,
          name: profile.name,
          email: profile.email,
          image: profile.picture,
          appRole: profile.app_role,
          appProfile: profile.app_profile,
        };
      },
    },
  ],
});`;

  const betterAuthClientSnippet = `// auth.ts pada aplikasi klien Next.js lain (Better Auth Generic OAuth)
import { betterAuth } from "better-auth";
import { genericOAuth } from "better-auth/plugins";

export const auth = betterAuth({
  plugins: [
    genericOAuth({
      config: [
        {
          providerId: "kodelokal",
          clientId: process.env.SSO_CLIENT_ID!, // "${clientId}"
          ${isPublicClient ? "pkce: true," : "clientSecret: process.env.SSO_CLIENT_SECRET!,\n          pkce: true,"}
          discoveryUrl: "${origin}/.well-known/openid-configuration",
          scopes: ["openid", "profile", "email", "offline_access"],
        },
      ],
    }),
  ],
});`;

  const spaPkceSnippet = `// Integrasi Frontend SPA (React / Vite / Vue) dengan PKCE S256
const SSO_URL = "${origin}";
const CLIENT_ID = "${clientId}";
const REDIRECT_URI = "${redirectUri}";

// 1. Arahkan user ke Authorization Endpoint (dengan code_challenge S256)
const params = new URLSearchParams({
  response_type: "code",
  client_id: CLIENT_ID,
  redirect_uri: REDIRECT_URI,
  scope: "openid profile email",
  state: crypto.randomUUID(),
  code_challenge: "<S256_BASE64URL_CHALLENGE>",
  code_challenge_method: "S256",
});
window.location.href = \`\${SSO_URL}/api/auth/oauth2/authorize?\${params}\`;

// 2. Di halaman callback, tukar code di POST \${SSO_URL}/api/auth/oauth2/token
// 3. Ambil profil lengkap & role di GET \${SSO_URL}/api/auth/oauth2/userinfo`;

  const claimsJson = JSON.stringify(
    {
      sub: "usr_9x8a7b...",
      name: "Budi Santoso",
      email: "budi@kodelokal.id",
      email_verified: true,
      global_role: "user",
      app_role: defaultRole,
      app_profile: sampleProfile,
    },
    null,
    2,
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>Endpoint & Konfigurasi OIDC — {appName}</CardTitle>
            <CardDescription>
              Gunakan parameter di bawah ini untuk menghubungkan aplikasi klien
              Anda ke KodeLokal SSO.
            </CardDescription>
          </div>
          <KodeLokalMascot
            mood="coding"
            size={72}
            className="hidden sm:block shrink-0"
          />
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <CopyBox label="Client ID" value={clientId} />
          <CopyBox
            label="OIDC Discovery URL"
            value={`${origin}/.well-known/openid-configuration`}
          />
          <CopyBox
            label="Authorization Endpoint"
            value={`${origin}/api/auth/oauth2/authorize`}
          />
          <CopyBox
            label="Token Endpoint"
            value={`${origin}/api/auth/oauth2/token`}
          />
          <CopyBox
            label="UserInfo Endpoint"
            value={`${origin}/api/auth/oauth2/userinfo`}
          />
          <CopyBox label="JWKS URL" value={`${origin}/api/auth/jwks`} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Contoh Kode Integrasi (Copy-Paste)</CardTitle>
          <CardDescription>
            Pilih framework yang digunakan oleh web app Anda.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="authjs">
            <TabsList>
              <TabsTrigger value="authjs">Next.js (Auth.js v5)</TabsTrigger>
              <TabsTrigger value="betterauth">
                Next.js (Better Auth)
              </TabsTrigger>
              <TabsTrigger value="spa">SPA / PKCE Manual</TabsTrigger>
              <TabsTrigger value="claims">Contoh Claims JSON</TabsTrigger>
            </TabsList>

            <TabsContent value="authjs">
              <pre className="overflow-x-auto rounded-xl border border-border bg-zinc-950 p-4 font-mono text-xs text-zinc-100">
                <code>{nextAuthSnippet}</code>
              </pre>
            </TabsContent>
            <TabsContent value="betterauth">
              <pre className="overflow-x-auto rounded-xl border border-border bg-zinc-950 p-4 font-mono text-xs text-zinc-100">
                <code>{betterAuthClientSnippet}</code>
              </pre>
            </TabsContent>
            <TabsContent value="spa">
              <pre className="overflow-x-auto rounded-xl border border-border bg-zinc-950 p-4 font-mono text-xs text-zinc-100">
                <code>{spaPkceSnippet}</code>
              </pre>
            </TabsContent>
            <TabsContent value="claims">
              <pre className="overflow-x-auto rounded-xl border border-border bg-zinc-950 p-4 font-mono text-xs text-emerald-300">
                <code>{claimsJson}</code>
              </pre>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
