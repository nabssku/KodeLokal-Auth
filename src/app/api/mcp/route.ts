import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { authenticateMcp } from "@/lib/mcp-auth";
import { createMcpServer } from "@/lib/mcp-server";
import { writeAuditLog } from "@/lib/sso-helpers";


function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

async function handle(req: Request) {
  const ip = clientIp(req);
  const a = await authenticateMcp(req, ip);
  if (!a.ok) {
    if (a.status === 401) {
      await writeAuditLog({
        action: "mcp.auth.rejected",
        metadata: { via: "mcp" },
        ipAddress: ip,
      });
    }
    return new Response(
      JSON.stringify({ error: a.status === 429 ? "rate_limited" : "unauthorized" }),
      {
        status: a.status,
        headers: {
          "content-type": "application/json",
          ...(a.status === 401 ? { "www-authenticate": "Bearer" } : {}),
        },
      },
    );
  }
  const server = createMcpServer({ ...a, ip });
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  return transport.handleRequest(req);
}

export { handle as POST, handle as GET, handle as DELETE };
