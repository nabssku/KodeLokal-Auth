import { oauthProviderOpenIdConfigMetadata } from "@better-auth/oauth-provider";
import { auth } from "@/lib/auth";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export const GET = oauthProviderOpenIdConfigMetadata(auth, {
  headers: CORS_HEADERS,
});

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}
