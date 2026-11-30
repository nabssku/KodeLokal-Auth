import { betterAuth } from "better-auth";
import { getOAuthState } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin, jwt } from "better-auth/plugins";
import { oauthProvider } from "@better-auth/oauth-provider";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { sendResetPasswordEmail, sendVerificationEmail } from "./email";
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
  socialProviders:
    googleClientId && googleClientSecret
      ? {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
            prompt: "select_account",
          },
        }
      : undefined,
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
  },
  plugins: [
    admin(),
    jwt(),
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
