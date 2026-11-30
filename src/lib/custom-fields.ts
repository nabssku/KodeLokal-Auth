import { z } from "zod";

export const CUSTOM_FIELD_TYPES = [
  "text",
  "email",
  "tel",
  "number",
  "select",
  "textarea",
  "checkbox",
  "date",
] as const;

export type CustomFieldType = (typeof CUSTOM_FIELD_TYPES)[number];

export interface CustomFieldOption {
  label: string;
  value: string;
}

export interface CustomFieldDefinition {
  id: string;
  key: string;
  label: string;
  type: CustomFieldType;
  placeholder?: string;
  helpText?: string;
  required: boolean;
  showOnSignUp: boolean;
  editableByUser: boolean;
  options?: CustomFieldOption[];
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  order: number;
}

export interface AppRoleDefinition {
  key: string;
  label: string;
  description?: string;
}

export const DEFAULT_APP_ROLES: AppRoleDefinition[] = [
  {
    key: "admin",
    label: "Admin",
    description: "Akses penuh untuk mengelola aplikasi klien ini.",
  },
  {
    key: "member",
    label: "Member",
    description: "Pengguna standar aplikasi klien.",
  },
];

export interface ClientPublicConfig {
  clientId: string;
  name: string;
  slug: string;
  tagline: string | null;
  logoUrl: string | null;
  accentColor: string;
  allowSignUp: boolean;
  allowGoogleAuth: boolean;
  allowEmailPassword: boolean;
  customFields: CustomFieldDefinition[];
  redirectUris: string[];
  isPublicClient: boolean;
}

export const customFieldOptionSchema = z.object({
  label: z.string().trim().min(1, "Label opsi wajib diisi"),
  value: z.string().trim().min(1, "Nilai opsi wajib diisi"),
});

export const customFieldDefinitionSchema = z.object({
  id: z.string().min(1),
  key: z
    .string()
    .trim()
    .min(1, "Key field wajib diisi")
    .regex(
      /^[a-z][a-z0-9_]*$/,
      "Key harus huruf kecil, angka, atau underscore dan diawali huruf",
    ),
  label: z.string().trim().min(1, "Label field wajib diisi"),
  type: z.enum(CUSTOM_FIELD_TYPES),
  placeholder: z.string().optional(),
  helpText: z.string().optional(),
  required: z.boolean(),
  showOnSignUp: z.boolean(),
  editableByUser: z.boolean(),
  options: z.array(customFieldOptionSchema).optional(),
  minLength: z.number().int().min(0).optional(),
  maxLength: z.number().int().min(1).optional(),
  pattern: z.string().optional(),
  order: z.number().int().min(0),
});

export const appRoleDefinitionSchema = z.object({
  key: z
    .string()
    .trim()
    .min(1, "Key role wajib diisi")
    .regex(/^[a-z][a-z0-9_-]*$/, "Key role hanya boleh huruf kecil, angka, - atau _"),
  label: z.string().trim().min(1, "Label role wajib diisi"),
  description: z.string().optional(),
});

/**
 * Mengubah string bebas menjadi key snake_case yang aman untuk JSON claim.
 */
export function sanitizeFieldKey(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!cleaned) return "field";
  return /^[a-z]/.test(cleaned) ? cleaned : `f_${cleaned}`;
}

/**
 * Mengubah nilai input kosong menjadi undefined agar validasi opsional konsisten.
 */
function isEmptyValue(val: unknown): boolean {
  if (val === undefined || val === null) return true;
  if (typeof val === "string") return val.trim().length === 0;
  return false;
}

/**
 * Membangun Zod object schema secara dinamis dari definisi customFields.
 */
export function buildDynamicZodSchema(
  fields: CustomFieldDefinition[],
): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  const sorted = [...fields].sort((a, b) => a.order - b.order);

  for (const field of sorted) {
    if (field.type === "checkbox") {
      if (field.required) {
        shape[field.key] = z
          .boolean({
            message: `${field.label} wajib dicentang`,
          })
          .refine((v) => v === true, {
            message: `${field.label} wajib disetujui`,
          });
      } else {
        shape[field.key] = z.boolean().optional().default(false);
      }
      continue;
    }

    if (field.type === "number") {
      const baseNum = z.preprocess((raw) => {
        if (isEmptyValue(raw)) return undefined;
        const n = typeof raw === "number" ? raw : Number(raw);
        return Number.isNaN(n) ? raw : n;
      }, z.number({ message: `${field.label} harus berupa angka yang valid` }));

      shape[field.key] = field.required
        ? baseNum
        : baseNum.optional();
      continue;
    }

    if (field.type === "select") {
      const validValues = (field.options ?? []).map((o) => o.value);
      let strSchema: z.ZodType<string> = z.string({
        message: `${field.label} wajib dipilih`,
      });
      if (field.required) {
        strSchema = (strSchema as z.ZodString).min(
          1,
          `${field.label} wajib dipilih`,
        );
      }
      const checked = strSchema.refine(
        (val) => {
          if (!val) return !field.required;
          return validValues.length === 0 || validValues.includes(val);
        },
        { message: `Pilihan untuk ${field.label} tidak valid` },
      );

      shape[field.key] = field.required
        ? checked
        : z.preprocess(
            (v) => (isEmptyValue(v) ? undefined : v),
            checked.optional(),
          );
      continue;
    }

    // String-based types: text, email, tel, textarea, date
    let str = z.string({
      message: `${field.label} wajib diisi`,
    });

    if (field.required) {
      str = str.trim().min(1, `${field.label} wajib diisi`);
    } else {
      str = str.trim();
    }

    if (field.type === "email") {
      str = str.email(`Format email pada ${field.label} tidak valid`);
    } else if (field.type === "tel") {
      str = str.regex(
        /^[+0-9()\s-]{6,22}$/,
        `Nomor telepon pada ${field.label} tidak valid`,
      );
    } else if (field.type === "date") {
      str = str.regex(
        /^\d{4}-\d{2}-\d{2}$/,
        `Format tanggal pada ${field.label} harus YYYY-MM-DD`,
      );
    }

    if (field.minLength !== undefined && field.minLength > 0) {
      str = str.min(
        field.minLength,
        `${field.label} minimal ${field.minLength} karakter`,
      );
    }
    if (field.maxLength !== undefined && field.maxLength > 0) {
      str = str.max(
        field.maxLength,
        `${field.label} maksimal ${field.maxLength} karakter`,
      );
    }
    if (field.pattern) {
      try {
        const regex = new RegExp(field.pattern);
        str = str.regex(regex, `Format ${field.label} tidak sesuai`);
      } catch {
        // Abaikan regex pattern yang tidak valid dari input admin
      }
    }

    shape[field.key] = field.required
      ? str
      : z.preprocess((v) => (isEmptyValue(v) ? undefined : v), str.optional());
  }

  return z.object(shape);
}

/**
 * Mengembalikan daftar field wajib yang belum terisi di data profil user.
 */
export function getMissingRequiredFields(
  fields: CustomFieldDefinition[],
  currentData: Record<string, unknown> | null | undefined,
): CustomFieldDefinition[] {
  const data = currentData ?? {};
  return [...fields]
    .sort((a, b) => a.order - b.order)
    .filter((field) => {
      if (!field.required) return false;
      const value = data[field.key];
      if (field.type === "checkbox") {
        return value !== true;
      }
      if (field.type === "number") {
        return value === undefined || value === null || value === "" || Number.isNaN(Number(value));
      }
      return typeof value !== "string" ? value === undefined || value === null : value.trim().length === 0;
    });
}
