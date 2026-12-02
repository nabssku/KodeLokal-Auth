"use client";

import * as React from "react";
import { Check, Copy, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface TokenRow {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  expiresAt: string;
  revokedAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

const SCOPE_LABEL: Record<string, string> = {
  "apps:read": "Baca app",
  "apps:write": "Buat dan ubah app",
  "apps:destructive": "Rotate secret, hapus app, ubah redirect URI",
};

const fmt = (d: string | null) =>
  d
    ? new Date(d).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })
    : "Belum pernah";

function statusOf(t: TokenRow) {
  if (t.revokedAt) return "Dicabut";
  if (new Date(t.expiresAt).getTime() <= Date.now()) return "Kedaluwarsa";
  return "Aktif";
}

export default function AdminTokensPage() {
  const [tokens, setTokens] = React.useState<TokenRow[]>([]);
  const [state, setState] = React.useState<"loading" | "error" | "ready">("loading");

  const [createOpen, setCreateOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [days, setDays] = React.useState(30);
  const [scopes, setScopes] = React.useState<string[]>(["apps:read", "apps:write"]);
  const [saving, setSaving] = React.useState(false);
  const [newToken, setNewToken] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const copyRef = React.useRef<HTMLButtonElement>(null);

  const [revoking, setRevoking] = React.useState<TokenRow | null>(null);

  const load = React.useCallback(async () => {
    try {
      const res = await fetch("/api/admin/tokens");
      if (!res.ok) throw new Error();
      const json = (await res.json()) as { tokens: TokenRow[] };
      setTokens(json.tokens);
      setState("ready");
    } catch {
      setState("error");
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  React.useEffect(() => {
    if (newToken) copyRef.current?.focus();
  }, [newToken]);

  const toggleScope = (s: string) =>
    setScopes((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));

  async function create() {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/tokens", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, days, scopes }),
      });
      const json = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !json.token) {
        toast.error(json.error || "Gagal membuat token.");
        return;
      }
      setNewToken(json.token);
      setCreateOpen(false);
      setName("");
      void load();
    } catch {
      toast.error("Gagal membuat token.");
    } finally {
      setSaving(false);
    }
  }

  async function revoke() {
    if (!revoking) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/tokens/${revoking.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast.success("Token dicabut.");
      setRevoking(null);
      void load();
    } catch {
      toast.error("Gagal mencabut token.");
    } finally {
      setSaving(false);
    }
  }

  async function copy() {
    if (!newToken) return;
    await navigator.clipboard.writeText(newToken);
    setCopied(true);
  }

  function closeReveal() {
    setNewToken(null);
    setCopied(false);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Token API</h1>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Token untuk menyambungkan agent ke endpoint MCP. Token hanya tampil sekali saat
            dibuat.
          </p>
        </div>
        <Button className="min-h-11" onClick={() => setCreateOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Buat token
        </Button>
      </div>

      {state === "loading" ? (
        <Card className="flex items-center justify-center py-12 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Memuat token...
        </Card>
      ) : state === "error" ? (
        <Card className="flex flex-col items-center gap-3 py-12 text-sm">
          <p>Gagal memuat token.</p>
          <Button variant="outline" className="min-h-11" onClick={() => {
              setState("loading");
              void load();
            }}
          >
            Coba lagi
          </Button>
        </Card>
      ) : tokens.length === 0 ? (
        <Card className="py-12 text-center text-sm text-muted-foreground">
          Belum ada token. Buat satu untuk menyambungkan agent.
        </Card>
      ) : (
        <ul className="grid gap-3">
          {tokens.map((t) => {
            const st = statusOf(t);
            return (
              <li key={t.id}>
                <Card className="grid gap-3 p-4 md:grid-cols-[1.2fr_1fr_1fr_auto] md:items-center">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{t.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">{t.prefix}…</p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {t.scopes.map((s) => (
                      <Badge key={s} variant="outline">
                        {s}
                      </Badge>
                    ))}
                  </div>
                  <dl className="text-xs text-muted-foreground">
                    <div>Dibuat: {fmt(t.createdAt)}</div>
                    <div>Kedaluwarsa: {fmt(t.expiresAt)}</div>
                    <div>Terakhir dipakai: {fmt(t.lastUsedAt)}</div>
                  </dl>
                  <div className="flex items-center gap-2">
                    <Badge variant={st === "Aktif" ? "default" : "outline"}>{st}</Badge>
                    {st === "Aktif" ? (
                      <Button
                        variant="outline"
                        className="min-h-11"
                        onClick={() => setRevoking(t)}
                      >
                        Cabut
                      </Button>
                    ) : null}
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent onClose={() => setCreateOpen(false)}>
          <DialogHeader>
            <DialogTitle>Buat token</DialogTitle>
            <DialogDescription>Pilih nama, masa berlaku, dan hak akses.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="tk-name">Nama</Label>
              <Input
                id="tk-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Agent Rizky"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tk-days">Masa berlaku</Label>
              <select
                id="tk-days"
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value={7}>7 hari</option>
                <option value={30}>30 hari</option>
                <option value={90}>90 hari</option>
              </select>
            </div>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Hak akses</legend>
              {Object.entries(SCOPE_LABEL).map(([s, label]) => (
                <label key={s} className="flex min-h-11 items-start gap-3 text-sm">
                  <Checkbox
                    className="mt-1"
                    checked={scopes.includes(s)}
                    onChange={() => toggleScope(s)}
                  />
                  <span>
                    <span className="font-mono text-xs">{s}</span> {label}
                    {s === "apps:destructive" ? (
                      <span className="block text-xs text-destructive">
                        Berisiko: salah pakai memutus login app yang sedang jalan.
                      </span>
                    ) : null}
                  </span>
                </label>
              ))}
            </fieldset>
          </div>
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setCreateOpen(false)}>
              Batal
            </Button>
            <Button
              className="min-h-11"
              disabled={saving || name.trim().length < 2 || scopes.length === 0}
              onClick={() => void create()}
            >
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Buat token
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reveal: tidak menutup lewat klik luar atau Escape. */}
      <Dialog open={newToken !== null} onOpenChange={() => undefined}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Token dibuat</DialogTitle>
            <DialogDescription>
              Tidak akan ditampilkan lagi. Salin sekarang dan simpan di pengaturan MCP server.
            </DialogDescription>
          </DialogHeader>
          <code className="block break-all rounded-md border border-border bg-muted p-3 text-xs">
            {newToken}
          </code>
          <DialogFooter>
            <Button ref={copyRef} className="min-h-11" onClick={() => void copy()}>
              {copied ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
              {copied ? "Tersalin" : "Salin"}
            </Button>
            <Button variant="outline" className="min-h-11" onClick={closeReveal}>
              Selesai
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={revoking !== null} onOpenChange={(o) => !o && setRevoking(null)}>
        <DialogContent onClose={() => setRevoking(null)}>
          <DialogHeader>
            <DialogTitle>Cabut token</DialogTitle>
            <DialogDescription>
              Token &quot;{revoking?.name}&quot; langsung berhenti bekerja. Tidak bisa dibatalkan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setRevoking(null)}>
              Batal
            </Button>
            <Button className="min-h-11" disabled={saving} onClick={() => void revoke()}>
              Cabut
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
