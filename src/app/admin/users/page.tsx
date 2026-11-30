"use client";

import * as React from "react";
import {
  CheckCircle2,
  Loader2,
  Search,
  Shield,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { KodeLokalMascot } from "@/components/brand/kodelokal-brand";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  AppRoleDefinition,
  CustomFieldDefinition,
} from "@/lib/custom-fields";

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  image: string | null;
  emailVerified: boolean;
  role: string;
  banned: boolean;
  createdAt: string;
  appRoles: { clientId: string; role: string }[];
  appProfiles: {
    clientId: string;
    data: Record<string, unknown>;
    completedAt: string | null;
  }[];
}

interface AdminAppMeta {
  clientId: string;
  name: string;
  defaultRole: string;
  availableRoles: AppRoleDefinition[];
  customFields: CustomFieldDefinition[];
}

export default function AdminUsersPage() {
  const [users, setUsers] = React.useState<AdminUserRow[]>([]);
  const [apps, setApps] = React.useState<AdminAppMeta[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");

  const [selectedUser, setSelectedUser] = React.useState<AdminUserRow | null>(
    null,
  );
  const [savingUser, setSavingUser] = React.useState(false);

  const fetchData = React.useCallback(async (q = "") => {
    try {
      const url = q
        ? `/api/admin/users?q=${encodeURIComponent(q)}`
        : "/api/admin/users";
      const res = await fetch(url);
      if (!res.ok) throw new Error();
      const json = (await res.json()) as {
        users: AdminUserRow[];
        apps: AdminAppMeta[];
      };
      setUsers(json.users ?? []);
      setApps(json.apps ?? []);
      setSelectedUser((prev) => {
        if (!prev) return null;
        return json.users.find((u) => u.id === prev.id) ?? null;
      });
    } catch {
      toast.error("Gagal memuat daftar pengguna.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadData = React.useCallback(
    async (q = "") => {
      setLoading(true);
      await fetchData(q);
    },
    [fetchData],
  );

  React.useEffect(() => {
    let active = true;
    fetch("/api/admin/users")
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const json = (await res.json()) as {
          users: AdminUserRow[];
          apps: AdminAppMeta[];
        };
        if (!active) return;
        setUsers(json.users ?? []);
        setApps(json.apps ?? []);
      })
      .catch(() => {
        if (active) toast.error("Gagal memuat daftar pengguna.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const appMap = React.useMemo(
    () => new Map(apps.map((a) => [a.clientId, a])),
    [apps],
  );

  const handleGlobalUpdate = async (
    userId: string,
    patch: { role?: "admin" | "user"; banned?: boolean },
  ) => {
    setSavingUser(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(json.error || "Gagal memperbarui pengguna.");
        return;
      }
      toast.success("Status pengguna diperbarui.");
      void loadData(search);
    } catch {
      toast.error("Terjadi kesalahan saat memperbarui pengguna.");
    } finally {
      setSavingUser(false);
    }
  };

  const handleAssignAppRole = async (
    userId: string,
    clientId: string,
    role: string,
  ) => {
    setSavingUser(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}/roles`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, role }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(json.error || "Gagal menetapkan role aplikasi.");
        return;
      }
      toast.success("Role aplikasi diperbarui.");
      void loadData(search);
    } catch {
      toast.error("Terjadi kesalahan saat menetapkan role.");
    } finally {
      setSavingUser(false);
    }
  };

  const handleRemoveAppRole = async (userId: string, clientId: string) => {
    setSavingUser(true);
    try {
      const res = await fetch(
        `/api/admin/users/${userId}/roles?client_id=${encodeURIComponent(clientId)}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        toast.error("Gagal menghapus role aplikasi.");
        return;
      }
      toast.success("Role aplikasi dihapus.");
      void loadData(search);
    } catch {
      toast.error("Terjadi kesalahan saat menghapus role.");
    } finally {
      setSavingUser(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Pengguna & Peran (RBAC)
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Atur role pengguna per aplikasi klien dan tinjau profil kustom yang
            telah dilengkapi.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadData(search);
          }}
          className="flex w-full gap-2 sm:w-80"
        >
          <Input
            placeholder="Cari nama atau email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Button type="submit" variant="outline" size="icon">
            <Search className="h-4 w-4" />
          </Button>
        </form>
      </div>

      <Card>
        {loading ? (
          <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Memuat pengguna...
          </div>
        ) : users.length === 0 ? (
          <div className="flex flex-col items-center py-12 text-center">
            <KodeLokalMascot mood="sleepy" size={88} className="mb-2" />
            <p className="text-sm text-muted-foreground">
              Tidak ada pengguna yang cocok dengan pencarian Anda.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Pengguna</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Role Global</TableHead>
                <TableHead>Role per Aplikasi</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar src={u.image} name={u.name} />
                      <div>
                        <p className="font-medium">{u.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {u.email}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1.5">
                      {u.emailVerified ? (
                        <Badge variant="success">
                          <CheckCircle2 className="h-3 w-3" />
                          Terverifikasi
                        </Badge>
                      ) : (
                        <Badge variant="warning">Belum Verifikasi</Badge>
                      )}
                      {u.banned ? (
                        <Badge variant="destructive">Diblokir</Badge>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={u.role === "admin" ? "default" : "secondary"}
                    >
                      {u.role === "admin" ? "Super Admin" : "User"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {u.appRoles.length === 0 ? (
                      <span className="text-xs text-muted-foreground">—</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {u.appRoles.map((ar) => (
                          <Badge key={ar.clientId} variant="outline">
                            {appMap.get(ar.clientId)?.name || ar.clientId}:{" "}
                            <strong className="ml-1">{ar.role}</strong>
                          </Badge>
                        ))}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedUser(u)}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      Kelola Role & Profil
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Modal Kelola Role & Profil User */}
      <Dialog
        open={Boolean(selectedUser)}
        onOpenChange={(open) => {
          if (!open) setSelectedUser(null);
        }}
      >
        <DialogContent
          className="max-w-2xl"
          onClose={() => setSelectedUser(null)}
        >
          {selectedUser ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-[var(--brand-accent)]" />
                  Kelola Pengguna — {selectedUser.name}
                </DialogTitle>
                <DialogDescription>{selectedUser.email}</DialogDescription>
              </DialogHeader>

              <div className="space-y-6">
                {/* Global Access */}
                <div className="grid gap-3 rounded-xl border border-border bg-muted/30 p-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Role Global SSO</Label>
                    <Select
                      value={selectedUser.role}
                      disabled={savingUser}
                      onChange={(e) =>
                        handleGlobalUpdate(selectedUser.id, {
                          role: e.target.value as "admin" | "user",
                        })
                      }
                    >
                      <option value="user">User Biasa</option>
                      <option value="admin">Super Admin SSO</option>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Status Akun</Label>
                    <Button
                      type="button"
                      variant={selectedUser.banned ? "outline" : "destructive"}
                      className="w-full"
                      disabled={savingUser}
                      onClick={() =>
                        handleGlobalUpdate(selectedUser.id, {
                          banned: !selectedUser.banned,
                        })
                      }
                    >
                      {selectedUser.banned
                        ? "Buka Blokir Akun"
                        : "Blokir Pengguna"}
                    </Button>
                  </div>
                </div>

                {/* Per-App Roles & Profiles */}
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold">
                    Role & Profil per Aplikasi Klien
                  </h4>
                  {apps.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Belum ada aplikasi klien yang terdaftar.
                    </p>
                  ) : (
                    apps.map((appItem) => {
                      const assigned = selectedUser.appRoles.find(
                        (r) => r.clientId === appItem.clientId,
                      );
                      const profile = selectedUser.appProfiles.find(
                        (p) => p.clientId === appItem.clientId,
                      );
                      return (
                        <div
                          key={appItem.clientId}
                          className="space-y-3 rounded-xl border border-border p-4"
                        >
                          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                            <div>
                              <p className="text-sm font-semibold">
                                {appItem.name}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                Default: {appItem.defaultRole}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <Select
                                className="w-44"
                                value={assigned?.role ?? ""}
                                disabled={savingUser}
                                onChange={(e) => {
                                  if (!e.target.value) return;
                                  void handleAssignAppRole(
                                    selectedUser.id,
                                    appItem.clientId,
                                    e.target.value,
                                  );
                                }}
                              >
                                <option value="">— Belum diatur —</option>
                                {appItem.availableRoles.map((r) => (
                                  <option key={r.key} value={r.key}>
                                    {r.label} ({r.key})
                                  </option>
                                ))}
                              </Select>
                              {assigned ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="text-red-500"
                                  disabled={savingUser}
                                  onClick={() =>
                                    handleRemoveAppRole(
                                      selectedUser.id,
                                      appItem.clientId,
                                    )
                                  }
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              ) : null}
                            </div>
                          </div>

                          {profile &&
                          Object.keys(profile.data ?? {}).length > 0 ? (
                            <div className="grid gap-2 rounded-lg bg-muted/40 p-3 text-xs sm:grid-cols-2">
                              {Object.entries(profile.data).map(([k, v]) => (
                                <div key={k}>
                                  <span className="text-muted-foreground">
                                    {k}:{" "}
                                  </span>
                                  <span className="font-medium">
                                    {String(v)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setSelectedUser(null)}
                >
                  Tutup
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
