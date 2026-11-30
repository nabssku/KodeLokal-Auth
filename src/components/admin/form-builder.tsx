"use client";

import * as React from "react";
import { useForm, type FieldValues } from "react-hook-form";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  Plus,
  Trash2,
} from "lucide-react";
import { DynamicFieldRenderer } from "@/components/auth/dynamic-field-renderer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  CUSTOM_FIELD_TYPES,
  sanitizeFieldKey,
  type CustomFieldDefinition,
  type CustomFieldType,
} from "@/lib/custom-fields";

const TYPE_LABELS: Record<CustomFieldType, string> = {
  text: "Teks Singkat",
  email: "Email",
  tel: "Nomor Telepon / WA",
  number: "Angka",
  select: "Pilihan Dropdown",
  textarea: "Teks Panjang",
  checkbox: "Kotak Centang (Persetujuan)",
  date: "Tanggal",
};

interface FormBuilderProps {
  fields: CustomFieldDefinition[];
  onChange: (next: CustomFieldDefinition[]) => void;
}

export function FormBuilder({ fields, onChange }: FormBuilderProps) {
  const {
    register,
    formState: { errors },
  } = useForm<FieldValues>();

  const sorted = React.useMemo(
    () => [...fields].sort((a, b) => a.order - b.order),
    [fields],
  );

  const reindex = (list: CustomFieldDefinition[]) =>
    list.map((item, idx) => ({ ...item, order: idx }));

  const addField = () => {
    const id = `fld_${Math.random().toString(36).slice(2, 8)}`;
    const nextIndex = sorted.length + 1;
    const newField: CustomFieldDefinition = {
      id,
      key: `field_${nextIndex}`,
      label: `Field Baru ${nextIndex}`,
      type: "text",
      placeholder: "",
      helpText: "",
      required: true,
      showOnSignUp: true,
      editableByUser: true,
      options: [],
      order: sorted.length,
    };
    onChange([...sorted, newField]);
  };

  const updateField = (
    id: string,
    patch: Partial<CustomFieldDefinition>,
  ) => {
    onChange(
      sorted.map((f) => {
        if (f.id !== id) return f;
        return { ...f, ...patch };
      }),
    );
  };

  const removeField = (id: string) => {
    onChange(reindex(sorted.filter((f) => f.id !== id)));
  };

  const moveField = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= sorted.length) return;
    const copy = [...sorted];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    onChange(reindex(copy));
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Editor List */}
      <div className="space-y-4 lg:col-span-7">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold">
              Daftar Field Pendaftaran Kustom ({sorted.length})
            </h3>
            <p className="text-xs text-muted-foreground">
              Field wajib otomatis ditagih pada form Sign Up maupun halaman
              Complete Profile bagi pendaftar Google.
            </p>
          </div>
          <Button type="button" size="sm" onClick={addField}>
            <Plus className="h-4 w-4" />
            Tambah Field
          </Button>
        </div>

        {sorted.length === 0 ? (
          <Card className="border-dashed p-8 text-center">
            <p className="text-sm font-medium">
              Belum ada field pendaftaran tambahan
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Klik &ldquo;Tambah Field&rdquo; untuk meminta No. HP, Instansi,
              NIM, Jabatan, atau pilihan lainnya dari pengguna aplikasi ini.
            </p>
          </Card>
        ) : (
          <div className="space-y-4">
            {sorted.map((field, index) => (
              <Card key={field.id} className="overflow-hidden">
                <CardHeader className="flex flex-row items-center justify-between gap-2 bg-muted/30 py-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <Badge variant="outline">#{index + 1}</Badge>
                    <span className="truncate text-sm font-semibold">
                      {field.label || "Tanpa Label"}
                    </span>
                    <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                      {field.key}
                    </code>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={index === 0}
                      onClick={() => moveField(index, -1)}
                      aria-label="Naikkan urutan"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={index === sorted.length - 1}
                      onClick={() => moveField(index, 1)}
                      aria-label="Turunkan urutan"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="text-red-500 hover:text-red-600"
                      onClick={() => removeField(field.id)}
                      aria-label="Hapus field"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 pt-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>Label Tampilan</Label>
                      <Input
                        value={field.label}
                        onChange={(e) => {
                          const newLabel = e.target.value;
                          const autoKey =
                            field.key.startsWith("field_") || !field.key
                              ? sanitizeFieldKey(newLabel)
                              : field.key;
                          updateField(field.id, {
                            label: newLabel,
                            key: autoKey,
                          });
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Key JSON Claim (snake_case)</Label>
                      <Input
                        value={field.key}
                        onChange={(e) =>
                          updateField(field.id, {
                            key: sanitizeFieldKey(e.target.value),
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>Tipe Input</Label>
                      <Select
                        value={field.type}
                        onChange={(e) => {
                          const nextType = e.target.value as CustomFieldType;
                          updateField(field.id, {
                            type: nextType,
                            options:
                              nextType === "select" &&
                              (!field.options || field.options.length === 0)
                                ? [
                                    { label: "Opsi 1", value: "opsi_1" },
                                    { label: "Opsi 2", value: "opsi_2" },
                                  ]
                                : field.options,
                          });
                        }}
                      >
                        {CUSTOM_FIELD_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {TYPE_LABELS[t]}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>Placeholder</Label>
                      <Input
                        placeholder="Contoh: 0812xxxx"
                        value={field.placeholder ?? ""}
                        onChange={(e) =>
                          updateField(field.id, {
                            placeholder: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label>Teks Bantuan (Opsional)</Label>
                    <Input
                      placeholder="Keterangan singkat di bawah input"
                      value={field.helpText ?? ""}
                      onChange={(e) =>
                        updateField(field.id, { helpText: e.target.value })
                      }
                    />
                  </div>

                  {field.type === "select" ? (
                    <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                          Daftar Pilihan Dropdown
                        </Label>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const curr = field.options ?? [];
                            updateField(field.id, {
                              options: [
                                ...curr,
                                {
                                  label: `Pilihan ${curr.length + 1}`,
                                  value: `pilihan_${curr.length + 1}`,
                                },
                              ],
                            });
                          }}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Opsi
                        </Button>
                      </div>
                      <div className="space-y-2">
                        {(field.options ?? []).map((opt, optIdx) => (
                          <div
                            key={`${field.id}-opt-${optIdx}`}
                            className="flex items-center gap-2"
                          >
                            <Input
                              placeholder="Label"
                              value={opt.label}
                              onChange={(e) => {
                                const next = [...(field.options ?? [])];
                                next[optIdx] = {
                                  ...opt,
                                  label: e.target.value,
                                };
                                updateField(field.id, { options: next });
                              }}
                            />
                            <Input
                              placeholder="Nilai (value)"
                              value={opt.value}
                              onChange={(e) => {
                                const next = [...(field.options ?? [])];
                                next[optIdx] = {
                                  ...opt,
                                  value: sanitizeFieldKey(e.target.value),
                                };
                                updateField(field.id, { options: next });
                              }}
                            />
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="text-red-500"
                              onClick={() => {
                                const next = (field.options ?? []).filter(
                                  (_, i) => i !== optIdx,
                                );
                                updateField(field.id, { options: next });
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-5 border-t border-border pt-3">
                    <label className="flex items-center gap-2 text-xs font-medium">
                      <Switch
                        checked={field.required}
                        onCheckedChange={(v) =>
                          updateField(field.id, { required: v })
                        }
                      />
                      Wajib Diisi
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium">
                      <Switch
                        checked={field.showOnSignUp}
                        onCheckedChange={(v) =>
                          updateField(field.id, { showOnSignUp: v })
                        }
                      />
                      Tampil di Sign Up
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium">
                      <Switch
                        checked={field.editableByUser}
                        onCheckedChange={(v) =>
                          updateField(field.id, { editableByUser: v })
                        }
                      />
                      Boleh Diedit User
                    </label>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Right: Live Preview */}
      <div className="lg:col-span-5">
        <Card className="sticky top-6">
          <CardHeader className="flex flex-row items-center gap-2 border-b border-border pb-4">
            <Eye className="h-4 w-4 text-[var(--brand-accent)]" />
            <CardTitle className="text-sm">Pratinjau Langsung Formulir</CardTitle>
          </CardHeader>
          <CardContent className="pt-5">
            {sorted.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                Tambahkan minimal satu field di sebelah kiri untuk melihat
                pratinjau form pendaftaran.
              </p>
            ) : (
              <div className="space-y-4">
                <DynamicFieldRenderer
                  fields={sorted}
                  register={register}
                  errors={errors}
                />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
