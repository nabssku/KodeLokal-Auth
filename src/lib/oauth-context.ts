import { AsyncLocalStorage } from "node:async_hooks";

export interface OAuthRequestContext {
  clientId?: string;
}

export const oauthContextStorage = new AsyncLocalStorage<OAuthRequestContext>();

/**
 * Mengekstrak client_id dari URL query, body oauth_query, atau header Referer
 * tanpa mengonsumsi stream body asli request.
 */
export async function extractClientIdFromRequest(
  req: Request,
): Promise<string | undefined> {
  try {
    const url = new URL(req.url);
    const fromQuery = url.searchParams.get("client_id");
    if (fromQuery) return fromQuery;

    if (req.method !== "GET" && req.method !== "HEAD") {
      const contentType = req.headers.get("content-type") ?? "";
      if (contentType.includes("application/json")) {
        const cloned = req.clone();
        const body = (await cloned.json().catch(() => null)) as {
          oauth_query?: string;
          client_id?: string;
        } | null;
        if (body?.client_id) return body.client_id;
        if (body?.oauth_query) {
          const oauthParams = new URLSearchParams(body.oauth_query);
          const fromOAuthQuery = oauthParams.get("client_id");
          if (fromOAuthQuery) return fromOAuthQuery;
        }
      }
    }

    const referer = req.headers.get("referer");
    if (referer) {
      const refUrl = new URL(referer);
      const fromReferer = refUrl.searchParams.get("client_id");
      if (fromReferer) return fromReferer;
    }
  } catch {
    return undefined;
  }
  return undefined;
}
