"use client";

import * as React from "react";
import { Check, Copy, Sparkles } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  AppRoleDefinition,
  CustomFieldDefinition,
} from "@/lib/custom-fields";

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

function CodeBlockWithCopy({
  code,
  label,
  textColorClass = "text-zinc-100",
}: {
  code: string;
  label: string;
  textColorClass?: string;
}) {
  const [copied, setCopied] = React.useState(false);
  const handleCopy = () => {
    void navigator.clipboard.writeText(code);
    setCopied(true);
    toast.success(`${label} disalin!`);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="relative">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={handleCopy}
        className="absolute right-3 top-3 z-10 h-7 px-2.5 text-xs"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-500" />
        ) : (
          <Copy className="h-3.5 w-3.5" />
        )}
        <span>{copied ? "Tersalin" : "Salin"}</span>
      </Button>
      <pre
        className={`overflow-x-auto rounded-xl border border-border bg-zinc-950 p-4 pr-24 font-mono text-xs leading-relaxed ${textColorClass}`}
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}

const emptySubscribe = () => () => {};

function mapFieldTsType(field: CustomFieldDefinition): string {
  if (field.type === "checkbox") return "boolean";
  if (field.type === "number") return "number";
  if (field.type === "select" && field.options && field.options.length > 0) {
    return field.options.map((o) => JSON.stringify(o.value)).join(" | ");
  }
  return "string";
}

export function IntegrationGuide({
  clientId,
  appName,
  redirectUris,
  postLogoutRedirectUris,
  isPublicClient,
  defaultRole,
  availableRoles,
  customFields,
}: {
  clientId: string;
  appName: string;
  redirectUris: string[];
  postLogoutRedirectUris: string[];
  isPublicClient: boolean;
  defaultRole: string;
  availableRoles: AppRoleDefinition[];
  customFields: CustomFieldDefinition[];
}) {
  const origin = React.useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => "https://auth.kodelokal.store",
  );

  const [promptCopied, setPromptCopied] = React.useState(false);

  const primaryRedirectUri =
    redirectUris[0] || "https://app-anda.com/api/auth/callback/kodelokal";
  const primaryLogoutUri =
    postLogoutRedirectUris[0] ||
    (() => {
      try {
        return new URL(primaryRedirectUri).origin;
      } catch {
        return "https://app-anda.com";
      }
    })();

  const sortedFields = React.useMemo(
    () => [...customFields].sort((a, b) => a.order - b.order),
    [customFields],
  );

  const sampleProfile = React.useMemo(() => {
    const out: Record<string, string | number | boolean> = {};
    for (const f of sortedFields) {
      if (f.type === "checkbox") out[f.key] = true;
      else if (f.type === "number") out[f.key] = 2026;
      else if (f.type === "select")
        out[f.key] = f.options?.[0]?.value ?? "opsi_1";
      else if (f.type === "tel") out[f.key] = "081234567890";
      else out[f.key] = `contoh_${f.key}`;
    }
    return out;
  }, [sortedFields]);

  const aiAgentPrompt = React.useMemo(() => {
    const rolesSection = availableRoles
      .map(
        (r) =>
          `- \`${r.key}\` (${r.label})${r.key === defaultRole ? " [DEFAULT untuk user baru]" : ""}${r.description ? `: ${r.description}` : ""}`,
      )
      .join("\n");

    const customFieldsSection =
      sortedFields.length === 0
        ? "- Aplikasi ini belum memiliki field profil kustom tambahan (`app_profile` berupa `{}`)."
        : sortedFields
            .map((f) => {
              const opts =
                f.type === "select" && f.options?.length
                  ? ` | opsi: ${f.options.map((o) => `\`${o.value}\` (${o.label})`).join(", ")}`
                  : "";
              return `- \`${f.key}\`: \`${mapFieldTsType(f)}\` — ${f.label} (${f.required ? "wajib" : "opsional"}${opts})`;
            })
            .join("\n");

    const tsProfileInterface =
      sortedFields.length === 0
        ? "export type KodeLokalAppProfile = Record<string, never>;"
        : `export interface KodeLokalAppProfile {\n${sortedFields
            .map(
              (f) =>
                `  ${f.key}${f.required ? "" : "?"}: ${mapFieldTsType(f)}; // ${f.label}`,
            )
            .join("\n")}\n}`;

    const envSnippet = isPublicClient
      ? `NEXT_PUBLIC_SSO_ISSUER="${origin}/api/auth"
NEXT_PUBLIC_SSO_DISCOVERY_URL="${origin}/.well-known/openid-configuration"
NEXT_PUBLIC_SSO_CLIENT_ID="${clientId}"
NEXT_PUBLIC_SSO_REDIRECT_URI="${primaryRedirectUri}"`
      : `SSO_ISSUER="${origin}/api/auth"
SSO_DISCOVERY_URL="${origin}/.well-known/openid-configuration"
SSO_CLIENT_ID="${clientId}"
SSO_CLIENT_SECRET="<TEMPEL_CLIENT_SECRET_DARI_ADMIN_SSO>"
SSO_REDIRECT_URI="${primaryRedirectUri}"`;

    return `Tolong integrasikan autentikasi Single Sign-On (SSO) **KodeLokal Auth** berbasis **OAuth 2.1 / OpenID Connect (OIDC) + PKCE** ke dalam proyek aplikasi **${appName}** ini.

### 1. Identitas & Konfigurasi Client App
- **Nama Aplikasi**: ${appName}
- **Client ID**: \`${clientId}\`
- **Tipe Client**: ${isPublicClient ? "Public Client (`token_endpoint_auth_method: \"none\"`, tanpa `client_secret`, wajib PKCE `S256`)" : "Confidential Client (`token_endpoint_auth_method: \"client_secret_basic\"` atau `\"client_secret_post\"`, membutuhkan `SSO_CLIENT_SECRET` di server + wajib PKCE `S256`)"}
- **Redirect URIs Terdaftar**:
${redirectUris.map((u) => `  - \`${u}\``).join("\n")}
- **Post-Logout Redirect URIs**:
${postLogoutRedirectUris.length > 0 ? postLogoutRedirectUris.map((u) => `  - \`${u}\``).join("\n") : `  - \`${primaryLogoutUri}\` (belum didaftarkan di Admin SSO — daftarkan jika memakai SSO Logout)`}

### 2. Endpoint OIDC KodeLokal Auth
- **Issuer**: \`${origin}/api/auth\`
- **OIDC Discovery URL**: \`${origin}/.well-known/openid-configuration\`
- **Authorization Endpoint**: \`${origin}/api/auth/oauth2/authorize\`
- **Token Endpoint**: \`${origin}/api/auth/oauth2/token\`
- **UserInfo Endpoint**: \`${origin}/api/auth/oauth2/userinfo\`
- **JWKS URL**: \`${origin}/api/auth/jwks\` (algoritma tanda tangan JWT adalah \`EdDSA\` — jangan hardcode \`RS256\`, verifikasi memakai JWKS)
- **End Session (Logout SSO)**: \`${origin}/api/auth/oauth2/end-session\`
- **Scopes wajib**: \`openid profile email offline_access\`
- **PKCE**: Wajib \`code_challenge_method=S256\` dan validasi parameter \`state\` CSRF.

### 3. Environment Variables yang Digunakan
\`\`\`env
${envSnippet}
\`\`\`

### 4. Kontrak Claims Token & UserInfo (SANGAT PENTING)
1. **Selalu ambil data profil dari UserInfo Endpoint (\`GET ${origin}/api/auth/oauth2/userinfo\`)** memakai header \`Authorization: Bearer <access_token>\` (atau pastikan library OIDC Anda memanggil endpoint UserInfo). Alasannya:
   - \`id_token\` membawa \`sub\`, \`app_role\`, \`app_profile\`, dan \`global_role\`.
   - Endpoint \`/oauth2/userinfo\` mengembalikan profil OIDC lengkap (\`sub\`, \`name\`, \`email\`, \`email_verified\`, \`picture\`, \`given_name\`, \`family_name\`) **BESERTA** \`app_role\`, \`app_profile\`, dan \`global_role\`.
2. **Role Aplikasi (\`app_role\`) untuk RBAC**:
${rolesSection}
   - Default role: \`${defaultRole}\`
   - Gunakan \`app_role\` untuk otorisasi/hak akses di dalam **${appName}** (bukan \`global_role\`, karena \`global_role\` adalah peran di server SSO pusat).
3. **Profil Kustom Aplikasi (\`app_profile\`)**:
${customFieldsSection}

\`\`\`ts
${tsProfileInterface}

export interface KodeLokalUserClaims {
  sub: string;
  name: string;
  email: string;
  email_verified: boolean;
  picture?: string;
  global_role: "admin" | "user";
  app_role: ${availableRoles.map((r) => JSON.stringify(r.key)).join(" | ") || '"member"'};
  app_profile: KodeLokalAppProfile;
}
\`\`\`

### 5. Instruksi Implementasi & Aturan Penting
1. **Jangan buat halaman login, registrasi, lupa password, atau form onboarding duplikat di aplikasi ini.** Tombol "Masuk" / "Daftar" harus mengarahkan pengguna langsung ke KodeLokal SSO (\`${origin}/api/auth/oauth2/authorize\` dengan PKCE \`S256\`). KodeLokal SSO sudah menangani login Email/Password, Google OAuth, serta pengisian \`app_profile\` (Complete Profile) sebelum user diarahkan kembali ke \`redirect_uri\`.
2. Di route callback (\`${primaryRedirectUri}\`):
   - Validasi \`state\` terhadap cookie/storage sesi sementara.
   - Tukar \`code\` + \`code_verifier\` ke \`POST ${origin}/api/auth/oauth2/token\` menggunakan \`Content-Type: application/x-www-form-urlencoded\`${isPublicClient ? " dengan `client_id`" : " dengan autentikasi `client_secret_basic` (atau `client_id` + `client_secret` di body)"}.
   - Ambil data user lengkap dari \`GET ${origin}/api/auth/oauth2/userinfo\`.
   - Simpan sesi pengguna secara aman di aplikasi (cookie \`HttpOnly\`, \`SameSite=Lax\`, \`Secure\` di produksi) bersama \`sub\`, \`email\`, \`name\`, \`picture\`, \`app_role\`, dan \`app_profile\`.
   - Jangan pernah membocorkan \`SSO_CLIENT_SECRET\` ke kode client/browser.
3. Jika aplikasi menggunakan **Next.js App Router + Auth.js v5 (\`next-auth\`)**, konfigurasi \`issuer: "${origin}/api/auth"\`, \`wellKnown: "${origin}/.well-known/openid-configuration"\`, \`checks: ["pkce", "state"]\`,${isPublicClient ? ' `client: { token_endpoint_auth_method: "none" }`,' : ' `client: { token_endpoint_auth_method: "client_secret_basic" }`,'} dan petakan \`profile.app_role\`, \`profile.app_profile\`, dan \`profile.global_role\` pada callback \`profile()\` & \`jwt()\`/\`session()\`.
4. Untuk tombol **Keluar (Logout)**, hapus sesi lokal aplikasi lalu (opsional) arahkan ke \`${origin}/api/auth/oauth2/end-session?post_logout_redirect_uri=${encodeURIComponent(primaryLogoutUri)}&id_token_hint=<ID_TOKEN>\`.
5. Setelah implementasi, verifikasi seluruh alur (redirect login, callback tukar token + userinfo, penyimpanan \`app_role\` & \`app_profile\`, proteksi halaman berdasarkan \`app_role\`, dan logout).`;
  }, [
    appName,
    availableRoles,
    clientId,
    defaultRole,
    isPublicClient,
    origin,
    postLogoutRedirectUris,
    primaryLogoutUri,
    primaryRedirectUri,
    redirectUris,
    sortedFields,
  ]);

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
      ${isPublicClient ? 'client: { token_endpoint_auth_method: "none" },' : 'clientSecret: process.env.SSO_CLIENT_SECRET!,\n      client: { token_endpoint_auth_method: "client_secret_basic" },'}
      checks: ["pkce", "state"],
      authorization: { params: { scope: "openid profile email offline_access" } },
      profile(profile) {
        return {
          id: profile.sub,
          name: profile.name,
          email: profile.email,
          image: profile.picture,
          appRole: profile.app_role,
          appProfile: profile.app_profile,
          globalRole: profile.global_role,
        };
      },
    },
  ],
  callbacks: {
    jwt({ token, profile }) {
      if (profile) {
        token.appRole = profile.app_role;
        token.appProfile = profile.app_profile;
        token.globalRole = profile.global_role;
      }
      return token;
    },
    session({ session, token }) {
      return {
        ...session,
        user: {
          ...session.user,
          appRole: token.appRole,
          appProfile: token.appProfile,
          globalRole: token.globalRole,
        },
      };
    },
  },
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
          // mapProfileToUser menerima klaim dari /oauth2/userinfo (app_role & app_profile)
          mapProfileToUser: (profile) => ({
            name: profile.name,
            email: profile.email,
            image: profile.picture,
            role: typeof profile.app_role === "string" ? profile.app_role : "${defaultRole}",
          }),
        },
      ],
    }),
  ],
});`;

  const spaPkceSnippet = `// Integrasi OAuth 2.1 + PKCE S256 (SPA / Custom Backend)
const SSO_URL = "${origin}";
const CLIENT_ID = "${clientId}";
const REDIRECT_URI = "${primaryRedirectUri}";

// 1. Arahkan user ke Authorization Endpoint dengan PKCE S256 + state
const params = new URLSearchParams({
  response_type: "code",
  client_id: CLIENT_ID,
  redirect_uri: REDIRECT_URI,
  scope: "openid profile email offline_access",
  state: crypto.randomUUID(),
  code_challenge: "<S256_BASE64URL_CHALLENGE>",
  code_challenge_method: "S256",
});
window.location.assign(\`\${SSO_URL}/api/auth/oauth2/authorize?\${params}\`);

// 2. Di halaman callback, tukar code menjadi token (x-www-form-urlencoded)
const tokenRes = await fetch(\`\${SSO_URL}/api/auth/oauth2/token\`, {
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({
    grant_type: "authorization_code",
    code: "<AUTHORIZATION_CODE>",
    redirect_uri: REDIRECT_URI,
    client_id: CLIENT_ID,
    code_verifier: "<PKCE_CODE_VERIFIER>",${isPublicClient ? "" : '\n    client_secret: "<SSO_CLIENT_SECRET_SERVER_ONLY>",'}
  }),
});
const { access_token, id_token } = await tokenRes.json();

// 3. Ambil identitas lengkap (name, email, picture, app_role, app_profile)
const userInfoRes = await fetch(\`\${SSO_URL}/api/auth/oauth2/userinfo\`, {
  headers: { Authorization: \`Bearer \${access_token}\` },
});
const userClaims = await userInfoRes.json();`;

  const claimsJson = JSON.stringify(
    {
      sub: "usr_9x8a7b...",
      name: "Budi Santoso",
      email: "budi@kodelokal.store",
      email_verified: true,
      picture: "https://lh3.googleusercontent.com/...",
      global_role: "user",
      app_role: defaultRole,
      app_profile: sampleProfile,
    },
    null,
    2,
  );

  const handleCopyPrompt = () => {
    void navigator.clipboard.writeText(aiAgentPrompt);
    setPromptCopied(true);
    toast.success("Prompt AI Agent disalin ke clipboard!");
    setTimeout(() => setPromptCopied(false), 2000);
  };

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
          <CopyBox label="Issuer URL" value={`${origin}/api/auth`} />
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
          <CopyBox label="JWKS URL (EdDSA)" value={`${origin}/api/auth/jwks`} />
          <CopyBox
            label="End Session / Logout SSO"
            value={`${origin}/api/auth/oauth2/end-session`}
          />
        </CardContent>
      </Card>

      {/* AI Agent Integration Prompt Card */}
      <Card className="border-[var(--brand-accent)]/40">
        <CardHeader className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default">
                <Sparkles className="h-3 w-3" />
                Siap Copy-Paste ke AI Agent
              </Badge>
              <Badge variant="outline">
                Sinkron dengan Branding, Form & RBAC
              </Badge>
            </div>
            <CardTitle className="pt-1">Prompt untuk AI Agent</CardTitle>
            <CardDescription>
              Tempelkan prompt ini ke AI coding assistant di proyek{" "}
              <strong>{appName}</strong> agar integrasi SSO KodeLokal langsung
              mengikuti endpoint, tipe client, role, dan skema{" "}
              <code>app_profile</code> aplikasi ini secara akurat.
            </CardDescription>
          </div>
          <Button
            type="button"
            onClick={handleCopyPrompt}
            className="shrink-0"
          >
            {promptCopied ? (
              <Check className="h-4 w-4" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            <span>
              {promptCopied ? "Prompt Tersalin!" : "Salin Prompt AI Agent"}
            </span>
          </Button>
        </CardHeader>
        <CardContent>
          <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl border border-border bg-zinc-950 p-4 font-mono text-xs leading-relaxed text-zinc-100">
            <code>{aiAgentPrompt}</code>
          </pre>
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
              <TabsTrigger value="claims">Contoh UserInfo JSON</TabsTrigger>
            </TabsList>

            <TabsContent value="authjs">
              <CodeBlockWithCopy
                label="Snippet Auth.js v5"
                code={nextAuthSnippet}
              />
            </TabsContent>
            <TabsContent value="betterauth">
              <CodeBlockWithCopy
                label="Snippet Better Auth"
                code={betterAuthClientSnippet}
              />
            </TabsContent>
            <TabsContent value="spa">
              <CodeBlockWithCopy
                label="Snippet PKCE Manual"
                code={spaPkceSnippet}
              />
            </TabsContent>
            <TabsContent value="claims">
              <CodeBlockWithCopy
                label="Contoh UserInfo JSON"
                code={claimsJson}
                textColorClass="text-emerald-300"
              />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
