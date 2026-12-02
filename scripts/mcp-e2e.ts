// Uji e2e MCP. Env: MCP_URL, DATABASE_URL (branch dev), MCP_TOKEN_RW, MCP_TOKEN_ALL (+ MCP_TOKEN_EXPIRED, MCP_TOKEN_REVOKED).
// Tidak pernah mencetak token atau secret.
import { Pool } from "@neondatabase/serverless";

const URL_ = process.env.MCP_URL!;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
let n = 0;
const fails: string[] = [];
const check = (name: string, ok: boolean) => {
  n++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}`);
  if (!ok) fails.push(name);
};

let rid = 0;
async function rpc(token: string | null, method: string, params?: unknown) {
  const res = await fetch(URL_, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++rid, method, params }),
  });
  const text = await res.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, json, text };
}
const call = (t: string, name: string, args: object) =>
  rpc(t, "tools/call", { name, arguments: args });
const sc = (r: any) => r.json?.result?.structuredContent;
const isErr = (r: any) => Boolean(r.json?.result?.isError);

const snap = async () =>
  (await pool.query(`select c.name, c.client_secret, c.redirect_uris, c.disabled from oauth_client c where c.name in ('KodeLokal RS','KodeLokal Perpus','KodeLokal Analytics','KodeLokal Antrian','KodeLokal Berita') order by c.name`)).rows;

async function main() {
  const RW = process.env.MCP_TOKEN_RW!, ALL = process.env.MCP_TOKEN_ALL!;
  const before = JSON.stringify(await snap());

  // 1
  check("1a tanpa header 401", (await rpc(null, "tools/list")).status === 401);
  check("1b token acak 401", (await rpc("klmcp_" + "a".repeat(43), "tools/list")).status === 401);
  check("1c dicabut 401", (await rpc(process.env.MCP_TOKEN_REVOKED!, "tools/list")).status === 401);
  check("1d kedaluwarsa 401", (await rpc(process.env.MCP_TOKEN_EXPIRED!, "tools/list")).status === 401);

  // 2
  const rwDel = await call(RW, "delete_app", { clientId: "x", confirmClientId: "x" });
  const rwRot = await call(RW, "rotate_client_secret", { clientId: "x" });
  const rwRed = await call(RW, "update_redirect_uris", { clientId: "x", redirectUris: ["https://a.test/cb"] });
  check("2 scope destructive ditolak (forbidden_scope)", [rwDel, rwRot, rwRed].every((r) => isErr(r) && sc(r)?.error === "forbidden_scope"));

  // 3
  const slug = "mcp-test-" + Math.random().toString(36).slice(2, 8);
  const cb = `https://${slug}.example.com/api/auth/callback/kodelokal`;
  const cr = await call(RW, "create_app", { name: slug, slug, redirectUris: [cb] });
  const created = sc(cr);
  const clientId: string = created?.clientId;
  const secret: string = created?.clientSecret;
  check("3a respons berisi clientSecret", Boolean(secret && clientId));
  const row = (await pool.query(`select client_secret from oauth_client where client_id=$1`, [clientId])).rows[0];
  const cfg = (await pool.query(`select slug from app_configs where client_id=$1`, [clientId])).rows[0];
  check("3b baris oauth_clients + app_configs ada", Boolean(row && cfg));
  check("3c secret di DB berupa hash", row?.client_secret !== secret && row?.client_secret?.length === 43);

  // 4
  const la = await call(RW, "list_apps", {});
  const ga = await call(RW, "get_app", { clientId });
  const joined = la.text + ga.text;
  check("4 list/get tanpa kunci secret & tanpa string secret", !/client_?secret/i.test(joined) && !joined.includes(secret));

  // 6 (rotate pakai ALL)
  const rot = await call(ALL, "rotate_client_secret", { clientId });
  const secret2: string = sc(rot)?.clientSecret;
  const row2 = (await pool.query(`select client_secret from oauth_client where client_id=$1`, [clientId])).rows[0];
  const h = (s: string) => require("node:crypto").createHash("sha256").update(s).digest("base64url");
  check("6 secret baru beda, hash berubah, lama tak cocok", Boolean(secret2) && secret2 !== secret && row2.client_secret !== row.client_secret && row2.client_secret === h(secret2) && row2.client_secret !== h(secret));

  // 7
  await call(RW, "set_app_disabled", { clientId, disabled: true });
  const d1 = sc(await call(RW, "get_app", { clientId }))?.app?.disabled;
  await call(RW, "set_app_disabled", { clientId, disabled: false });
  const d2 = sc(await call(RW, "get_app", { clientId }))?.app?.disabled;
  check("7 disabled true lalu false", d1 === true && d2 === false);

  // 8
  const newUri = `https://${slug}.example.com/cb2`;
  await call(ALL, "update_redirect_uris", { clientId, redirectUris: [newUri] });
  const saved = (await pool.query(`select redirect_uris from oauth_client where client_id=$1`, [clientId])).rows[0].redirect_uris;
  const badA = await call(ALL, "update_redirect_uris", { clientId, redirectUris: ["bukan-url"] });
  const badB = await call(ALL, "update_redirect_uris", { clientId, redirectUris: ["http://evil.example.com/cb"] });
  check("8 redirect tersimpan; tidak valid ditolak", saved[0] === newUri && isErr(badA) && isErr(badB));

  // 9
  const noConfirm = await call(ALL, "delete_app", { clientId, confirmClientId: "salah" });
  const stillThere = (await pool.query(`select 1 from oauth_client where client_id=$1`, [clientId])).rowCount === 1;
  check("9a delete tanpa confirm cocok ditolak", isErr(noConfirm) && stillThere);

  // 13 sebelum delete: client dikenali Better Auth authorize
  const authBase = process.env.AUTH_BASE!;
  const az = async (redir: string, id = clientId) => {
    const r = await fetch(`${authBase}/api/auth/oauth2/authorize?client_id=${id}&redirect_uri=${encodeURIComponent(redir)}&response_type=code&scope=openid&code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM&code_challenge_method=S256&state=x`, { headers: { accept: "application/json" } });
    return ((await r.json()) as { url?: string }).url ?? "";
  };
  const okUrl = await az(newUri);
  const badRedir = await az("https://salah.example.com/cb");
  const noClient = await az(newUri, "tidak-ada");
  const tok = async (s: string) =>
    (await fetch(`${authBase}/api/auth/oauth2/token`, {
      method: "POST",
      headers: { authorization: "Basic " + Buffer.from(`${clientId}:${s}`).toString("base64"), "content-type": "application/x-www-form-urlencoded" },
      body: "grant_type=authorization_code&code=bogus&redirect_uri=" + encodeURIComponent(newUri) + "&code_verifier=abc",
    })).status;
  // Parsial: login user + tukar code PKCE penuh butuh sesi user, tidak diotomasi.
  check("13 authorize->sign-in; redirect salah & client tak ada ditolak; secret benar 400 invalid_grant, salah 401", okUrl.startsWith("/sign-in") && /invalid_redirect/.test(badRedir) && /invalid_client/.test(noClient) && (await tok(secret2)) === 400 && (await tok("salah")) === 401);

  // 10 audit sebelum hapus
  const del = await call(ALL, "delete_app", { clientId, confirmClientId: clientId });
  const gone = (await pool.query(`select 1 from oauth_client where client_id=$1`, [clientId])).rowCount === 0;
  const cfgGone = (await pool.query(`select 1 from app_configs where client_id=$1`, [clientId])).rowCount === 0;
  check("9b delete cocok: app + app_configs hilang", !isErr(del) && gone && cfgGone);

  const logs = (await pool.query(`select action, metadata from audit_logs where client_id=$1 and action like 'mcp.%'`, [clientId])).rows;
  const actions = new Set(logs.map((l) => l.action));
  const need = ["mcp.app.created", "mcp.app.disabled", "mcp.app.redirect_updated", "mcp.app.secret_rotated", "mcp.app.deleted"];
  const meta = JSON.stringify(logs.map((l) => l.metadata));
  check("10 audit via=mcp + tokenId, tanpa secret", need.every((a) => actions.has(a)) && logs.every((l) => l.metadata?.via === "mcp" && l.metadata?.tokenId) && !meta.includes(secret) && !meta.includes(secret2));

  // 12
  check("12 lima app existing identik", JSON.stringify(await snap()) === before);

  console.log(`\n${n - fails.length}/${n} PASS`, fails.length ? "GAGAL: " + fails.join("; ") : "");
  await pool.end();
  process.exit(fails.length ? 1 : 0);
}
main().catch((e) => { console.error("e2e error:", e.message); process.exit(2); });
