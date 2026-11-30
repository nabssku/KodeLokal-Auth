import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import {
  extractClientIdFromRequest,
  oauthContextStorage,
} from "@/lib/oauth-context";

const handler = toNextJsHandler(auth);

export async function GET(request: Request) {
  const clientId = await extractClientIdFromRequest(request);
  return oauthContextStorage.run({ clientId }, () => handler.GET(request));
}

export async function POST(request: Request) {
  const clientId = await extractClientIdFromRequest(request);
  return oauthContextStorage.run({ clientId }, () => handler.POST(request));
}
