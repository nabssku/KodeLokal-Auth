import { betterAuth } from "better-auth";
import { createAuthMiddleware, getOAuthState } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import {
  admin,
  captcha,
  emailOTP,
  jwt,
  twoFactor,
} from "better-auth/plugins";
import { oauthProvider } from "@better-auth/oauth-provider";
import { and, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import {
  sendOtpEmail,
  sendResetPasswordEmail,
  sendSecurityAlertEmail,
  sendVerificationEmail,
} from "./email";
import { oauthContextStorage } from "./oauth-context";
import {
  ensureUserAppRole,
  getUserAppClaims,
  hasCompletedRequiredProfile,
} from "./sso-helpers";

const appBaseUrl =
  process.env.BETTER_AUTH_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "http://localhost:3000";

const authSecret =
  process.env.BETTER_AUTH_SECRET ||
  "dev-only-insecure-secret-change-in-production-32chars";

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
const githubClientId = process.env.GITHUB_CLIENT_ID;
const githubClientSecret = process.env.GITHUB_CLIENT_SECRET;
const turnstileSecretKey = process.env.TURNSTILE_SECRET_KEY;

function formatSecurityTimestamp(date: Date = new Date()): string {
  return date.toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }) + " WIB";
}

async function resolveCurrentOAuthClientId(): Promise<string | undefined> {
  const fromAls = oauthContextStorage.getStore()?.clientId;
  if (fromAls) return fromAls;

  try {
    const state = await getOAuthState();
    const serverQuery = state?.serverContext?.query;
    if (typeof serverQuery === "string") {
      const clientId = new URLSearchParams(serverQuery).get("client_id");
      if (clientId) return clientId;
    }
  } catch {
    // getOAuthState hanya tersedia di dalam endpoint context Better Auth
  }
  return undefined;
}

export const auth = betterAuth({
  appName: "KodeLokal Auth",
  baseURL: appBaseUrl,
  secret: authSecret,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  rateLimit: {
    enabled: true,
    window: 60,
    max: 60,
    storage: "database",
    customRules: {
      "/sign-in/email": { window: 60, max: 8 },
      "/sign-up/email": { window: 60, max: 5 },
      "/request-password-reset": { window: 60, max: 4 },
      "/send-verification-email": { window: 60, max: 4 },
      "/email-otp/send-verification-otp": { window: 60, max: 5 },
      "/email-otp/sign-in-email-otp": { window: 60, max: 8 },
      "/two-factor/verify-totp": { window: 60, max: 6 },
      "/two-factor/verify-backup-code": { window: 60, max: 6 },
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification:
      process.env.REQUIRE_EMAIL_VERIFICATION === "true",
    async sendResetPassword({ user, url }) {
      await sendResetPasswordEmail({
        to: user.email,
        name: user.name,
        url,
      });
    },
    async onPasswordReset({ user }) {
      void sendSecurityAlertEmail({
        to: user.email,
        name: user.name,
        event: "password_changed",
        details: [
          { label: "Waktu", value: formatSecurityTimestamp() },
          { label: "Metode", value: "Reset Kata Sandi via Email" },
        ],
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    async sendVerificationEmail({ user, url }) {
      await sendVerificationEmail({
        to: user.email,
        name: user.name,
        url,
      });
    },
  },
  socialProviders: {
    ...(googleClientId && googleClientSecret
      ? {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
            prompt: "select_account" as const,
          },
        }
      : {}),
    ...(githubClientId && githubClientSecret
      ? {
          github: {
            clientId: githubClientId,
            clientSecret: githubClientSecret,
            // user:email WAJIB: tanpa scope ini email user sering kosong dan mapping gagal.
            scope: ["read:user", "user:email"],
          },
        }
      : {}),
  },
  databaseHooks: {
    user: {
      create: {
        before: async (userData) => {
          const superAdminEmail = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
          if (
            superAdminEmail &&
            userData.email.trim().toLowerCase() === superAdminEmail
          ) {
            return {
              data: {
                ...userData,
                role: "admin",
              },
            };
          }
          return { data: userData };
        },
      },
    },
    session: {
      create: {
        after: async (newSession) => {
          try {
            const previousSessions = await db
              .select({
                ipAddress: schema.session.ipAddress,
                userAgent: schema.session.userAgent,
              })
              .from(schema.session)
              .where(
                and(
                  eq(schema.session.userId, newSession.userId),
                  ne(schema.session.id, newSession.id),
                ),
              )
              .orderBy(desc(schema.session.createdAt))
              .limit(10);

            // Jangan kirim alert pada login pertama kali saat baru daftar
            if (previousSessions.length === 0) return;

            const knownDevice = previousSessions.some(
              (s) =>
                (s.userAgent &&
                  newSession.userAgent &&
                  s.userAgent === newSession.userAgent) ||
                (s.ipAddress &&
                  newSession.ipAddress &&
                  s.ipAddress === newSession.ipAddress),
            );
            if (knownDevice) return;

            const [accountUser] = await db
              .select({ email: schema.user.email, name: schema.user.name })
              .from(schema.user)
              .where(eq(schema.user.id, newSession.userId))
              .limit(1);

            if (!accountUser?.email) return;

            void sendSecurityAlertEmail({
              to: accountUser.email,
              name: accountUser.name,
              event: "new_login",
              details: [
                { label: "Waktu", value: formatSecurityTimestamp() },
                {
                  label: "Perangkat",
                  value: newSession.userAgent
                    ? newSession.userAgent.slice(0, 110)
                    : "Tidak diketahui",
                },
                {
                  label: "Alamat IP",
                  value: newSession.ipAddress || "Tidak diketahui",
                },
              ],
            });
          } catch (err) {
            console.error("[KodeLokal-Auth] Gagal mengecek notifikasi login baru:", err);
          }
        },
      },
    },
  },
  hooks: {
    after: createAuthMiddleware(async (ctx) => {
      const session = ctx.context.session;
      if (!session?.user?.email) return;

      if (ctx.path === "/change-password") {
        void sendSecurityAlertEmail({
          to: session.user.email,
          name: session.user.name,
          event: "password_changed",
          details: [
            { label: "Waktu", value: formatSecurityTimestamp() },
            { label: "Metode", value: "Perubahan Kata Sandi di Portal Akun" },
          ],
        });
      } else if (ctx.path === "/two-factor/disable") {
        void sendSecurityAlertEmail({
          to: session.user.email,
          name: session.user.name,
          event: "two_factor_disabled",
          details: [{ label: "Waktu", value: formatSecurityTimestamp() }],
        });
      } else if (ctx.path === "/oauth2/consent") {
        const body = ctx.body as { accept?: boolean } | null;
        if (body?.accept) {
          const clientId = await resolveCurrentOAuthClientId();
          let appName = clientId || "Aplikasi Klien";
          if (clientId) {
            const [clientRow] = await db
              .select({ name: schema.oauthClient.name })
              .from(schema.oauthClient)
              .where(eq(schema.oauthClient.clientId, clientId))
              .limit(1);
            if (clientRow?.name) appName = clientRow.name;
          }
          void sendSecurityAlertEmail({
            to: session.user.email,
            name: session.user.name,
            event: "app_connected",
            details: [
              { label: "Aplikasi", value: appName },
              { label: "Waktu", value: formatSecurityTimestamp() },
            ],
          });
        }
      }
    }),
  },
  plugins: [
    admin(),
    jwt(),
    emailOTP({
      otpLength: 6,
      expiresIn: 300,
      sendVerificationOTP: async ({ email, otp, type }) => {
        await sendOtpEmail({ to: email, otp, type });
      },
    }),
    twoFactor({
      issuer: "KodeLokal Auth",
      otpOptions: {
        sendOTP: async ({ user, otp }) => {
          await sendOtpEmail({ to: user.email, otp, type: "two-factor" });
        },
      },
    }),
    ...(turnstileSecretKey
      ? [
          captcha({
            provider: "cloudflare-turnstile",
            secretKey: turnstileSecretKey,
            endpoints: [
              "/sign-in/email",
              "/sign-up/email",
              "/request-password-reset",
              "/email-otp/send-verification-otp",
            ],
          }),
        ]
      : []),
    oauthProvider({
      loginPage: "/sign-in",
      consentPage: "/consent",
      scopes: ["openid", "profile", "email", "offline_access"],
      allowInsecureRedirectUri: (url) =>
        url.hostname === "localhost" ||
        url.hostname === "127.0.0.1" ||
        url.hostname === "[::1]",
      clientPrivileges: ({ user }) => user?.role === "admin",
      postLogin: {
        page: "/complete-profile",
        shouldRedirect: async ({ user }) => {
          const clientId = await resolveCurrentOAuthClientId();
          if (!clientId) return false;
          const completed = await hasCompletedRequiredProfile(
            user.id,
            clientId,
          );
          if (completed) {
            await ensureUserAppRole(user.id, clientId);
            return false;
          }
          return true;
        },
        consentReferenceId: () => undefined,
      },
      customIdTokenClaims: async ({ user, metadata }) => {
        const clientId =
          typeof metadata?.appClientId === "string"
            ? metadata.appClientId
            : undefined;
        return getUserAppClaims(
          user.id,
          clientId,
          typeof user.role === "string" ? user.role : null,
        );
      },
      customAccessTokenClaims: async ({ user, metadata }) => {
        if (!user) return {};
        const clientId =
          typeof metadata?.appClientId === "string"
            ? metadata.appClientId
            : undefined;
        return getUserAppClaims(
          user.id,
          clientId,
          typeof user.role === "string" ? user.role : null,
        );
      },
      customUserInfoClaims: async ({ user, jwt: jwtPayload }) => {
        const clientId =
          (typeof jwtPayload?.client_id === "string"
            ? jwtPayload.client_id
            : undefined) ??
          (typeof jwtPayload?.azp === "string" ? jwtPayload.azp : undefined);
        return getUserAppClaims(
          user.id,
          clientId,
          typeof user.role === "string" ? user.role : null,
        );
      },
    }),
    nextCookies(),
  ],
});
