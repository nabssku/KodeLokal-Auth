import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import * as svc from "@/lib/app-service";
import { hasScope, type McpScope } from "@/lib/mcp-auth";
import { writeAuditLog } from "@/lib/sso-helpers";

export type McpCtx = {
  tokenId: string;
  tokenPrefix: string;
  scopes: string[];
  actorUserId: string;
  ip: string;
};

const SECRET_NOTE =
  "Secret ini hanya muncul sekali. Simpan langsung ke env, jangan tulis ulang.";

type Result = {
  content: { type: "text"; text: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
};

const ok = (text: string, data: Record<string, unknown>): Result => ({
  content: [{ type: "text", text }],
  structuredContent: data,
});
const fail = (code: string, message: string): Result => ({
  content: [{ type: "text", text: `${code}: ${message}` }],
  structuredContent: { error: code, message },
  isError: true,
});

export function createMcpServer(ctx: McpCtx) {
  const server = new McpServer({ name: "kodelokal-auth", version: "1.0.0" });

  async function run(
    scope: McpScope,
    tool: string,
    audit: { action: string; clientId?: string; keys?: string[] } | null,
    fn: () => Promise<Result>,
  ): Promise<Result> {
    if (!hasScope(ctx.scopes, scope)) {
      return fail("forbidden_scope", `Token tidak punya scope ${scope}.`);
    }
    try {
      const res = await fn();
      if (audit && !res.isError) {
        await writeAuditLog({
          actorUserId: ctx.actorUserId,
          clientId: audit.clientId ?? null,
          action: audit.action,
          metadata: {
            via: "mcp",
            tokenId: ctx.tokenId,
            tokenPrefix: ctx.tokenPrefix,
            tool,
            changedKeys: audit.keys ?? [],
          },
          ipAddress: ctx.ip,
        });
      }
      return res;
    } catch (e) {
      if (e instanceof svc.ServiceError) return fail(e.code, e.message);
      // Jangan teruskan objek error mentah: bisa memuat secret.
      console.error("[mcp] tool gagal:", tool);
      return fail("internal", "Terjadi kesalahan di server.");
    }
  }

  const url = z.string().url();
  const read = { readOnlyHint: true };

  server.registerTool(
    "list_apps",
    { description: "Daftar app SSO terdaftar (tanpa secret).", annotations: read },
    () =>
      run("apps:read", "list_apps", null, async () => {
        const apps = await svc.listApps();
        return ok(`${apps.length} app.`, { apps });
      }),
  );

  server.registerTool(
    "get_app",
    {
      description: "Detail satu app beserta statistik (tanpa secret).",
      inputSchema: { clientId: z.string().min(1) },
      annotations: read,
    },
    ({ clientId }) =>
      run("apps:read", "get_app", null, async () => {
        const app = await svc.getApp(clientId);
        return ok(`App ${app.name}.`, { app });
      }),
  );

  server.registerTool(
    "create_app",
    {
      description:
        "Daftarkan app SSO baru. clientSecret hanya muncul sekali di respons ini.",
      inputSchema: {
        name: z.string().trim().min(2),
        slug: z.string().trim().min(2).optional(),
        redirectUris: z.array(url).min(1),
        postLogoutRedirectUris: z.array(url).optional(),
        isPublicClient: z.boolean().optional(),
        skipConsent: z.boolean().optional(),
      },
      annotations: { idempotentHint: false },
    },
    (input) =>
      run("apps:write", "create_app", null, async () => {
        const created = await svc.createApp(ctx.actorUserId, input);
        await writeAuditLog({
          actorUserId: ctx.actorUserId,
          clientId: created.clientId,
          action: "mcp.app.created",
          metadata: {
            via: "mcp",
            tokenId: ctx.tokenId,
            tokenPrefix: ctx.tokenPrefix,
            tool: "create_app",
            changedKeys: ["name", "redirectUris"],
          },
          ipAddress: ctx.ip,
        });
        return ok(
          `App dibuat: ${created.clientId}.${created.clientSecret ? " " + SECRET_NOTE : ""}`,
          created,
        );
      }),
  );

  server.registerTool(
    "update_app",
    {
      description:
        "Ubah nama, tagline, logo, warna aksen, atau post-logout URI. Tidak menyentuh redirectUris.",
      inputSchema: {
        clientId: z.string().min(1),
        name: z.string().trim().min(2).optional(),
        tagline: z.string().trim().nullable().optional(),
        logoUrl: z.string().trim().nullable().optional(),
        accentColor: z.string().trim().optional(),
        postLogoutRedirectUris: z.array(url).optional(),
      },
    },
    ({ clientId, ...rest }) =>
      run("apps:write", "update_app", { action: "mcp.app.updated", clientId }, async () => {
        const keys = await svc.updateApp(clientId, rest);
        return ok("App diperbarui.", { clientId, changedKeys: keys });
      }),
  );

  server.registerTool(
    "set_app_disabled",
    {
      description: "Nonaktifkan atau aktifkan app. Pengganti aman untuk hapus.",
      inputSchema: { clientId: z.string().min(1), disabled: z.boolean() },
    },
    ({ clientId, disabled }) =>
      run(
        "apps:write",
        "set_app_disabled",
        { action: "mcp.app.disabled", clientId, keys: ["disabled"] },
        async () => {
          await svc.setAppDisabled(clientId, disabled);
          return ok(disabled ? "App dinonaktifkan." : "App diaktifkan.", {
            clientId,
            disabled,
          });
        },
      ),
  );

  server.registerTool(
    "update_redirect_uris",
    {
      description:
        "Ganti seluruh daftar redirect URI. Salah isi memutus login app yang sedang jalan.",
      inputSchema: { clientId: z.string().min(1), redirectUris: z.array(z.string()).min(1) },
      annotations: { destructiveHint: true },
    },
    ({ clientId, redirectUris }) =>
      run(
        "apps:destructive",
        "update_redirect_uris",
        { action: "mcp.app.redirect_updated", clientId, keys: ["redirectUris"] },
        async () => {
          await svc.updateRedirectUris(clientId, redirectUris);
          return ok("Redirect URI diganti.", { clientId, redirectUris });
        },
      ),
  );

  server.registerTool(
    "rotate_client_secret",
    {
      description:
        "Buat client secret baru. Secret lama mati seketika. Secret baru hanya muncul sekali.",
      inputSchema: { clientId: z.string().min(1) },
      annotations: { destructiveHint: true },
    },
    ({ clientId }) =>
      run(
        "apps:destructive",
        "rotate_client_secret",
        { action: "mcp.app.secret_rotated", clientId, keys: ["clientSecret"] },
        async () => {
          const clientSecret = await svc.rotateClientSecret(clientId);
          return ok(`Secret dirotasi. ${SECRET_NOTE}`, { clientId, clientSecret });
        },
      ),
  );

  server.registerTool(
    "delete_app",
    {
      description:
        "Hapus app permanen beserta consent, role, dan profil user app. confirmClientId wajib sama dengan clientId.",
      inputSchema: { clientId: z.string().min(1), confirmClientId: z.string().min(1) },
      annotations: { destructiveHint: true },
    },
    ({ clientId, confirmClientId }) =>
      run(
        "apps:destructive",
        "delete_app",
        { action: "mcp.app.deleted", clientId },
        async () => {
          await svc.deleteApp(clientId, confirmClientId);
          return ok("App dihapus.", { clientId });
        },
      ),
  );

  server.registerTool(
    "list_audit_logs",
    {
      description: "50 baris audit log terakhir, filter clientId dan action.",
      inputSchema: { clientId: z.string().optional(), action: z.string().optional() },
      annotations: read,
    },
    (f) =>
      run("apps:read", "list_audit_logs", null, async () => {
        const logs = await svc.listAuditLogs(f);
        return ok(`${logs.length} baris.`, { logs });
      }),
  );

  return server;
}
