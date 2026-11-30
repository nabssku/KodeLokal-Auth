import { describe, expect, it } from "vitest";
import {
  buildDynamicZodSchema,
  getMissingRequiredFields,
  sanitizeFieldKey,
  type CustomFieldDefinition,
} from "../custom-fields";

const sampleFields: CustomFieldDefinition[] = [
  {
    id: "1",
    key: "full_phone",
    label: "Nomor Telepon",
    type: "tel",
    required: true,
    showOnSignUp: true,
    editableByUser: true,
    order: 0,
  },
  {
    id: "2",
    key: "work_email",
    label: "Email Kantor",
    type: "email",
    required: false,
    showOnSignUp: true,
    editableByUser: true,
    order: 1,
  },
  {
    id: "3",
    key: "graduation_year",
    label: "Tahun Lulus",
    type: "number",
    required: true,
    showOnSignUp: true,
    editableByUser: true,
    order: 2,
  },
  {
    id: "4",
    key: "division",
    label: "Divisi",
    type: "select",
    required: true,
    showOnSignUp: true,
    editableByUser: true,
    options: [
      { label: "Engineering", value: "eng" },
      { label: "Design", value: "design" },
    ],
    order: 3,
  },
  {
    id: "5",
    key: "bio",
    label: "Bio Singkat",
    type: "textarea",
    required: false,
    showOnSignUp: true,
    editableByUser: true,
    maxLength: 50,
    order: 4,
  },
  {
    id: "6",
    key: "birth_date",
    label: "Tanggal Lahir",
    type: "date",
    required: false,
    showOnSignUp: true,
    editableByUser: true,
    order: 5,
  },
  {
    id: "7",
    key: "nickname",
    label: "Nama Panggilan",
    type: "text",
    required: true,
    minLength: 3,
    showOnSignUp: true,
    editableByUser: true,
    order: 6,
  },
  {
    id: "8",
    key: "agree_terms",
    label: "Setuju Syarat & Ketentuan",
    type: "checkbox",
    required: true,
    showOnSignUp: true,
    editableByUser: false,
    order: 7,
  },
];

describe("sanitizeFieldKey", () => {
  it("mengubah label bebas menjadi snake_case yang aman", () => {
    expect(sanitizeFieldKey("Nomor HP / WhatsApp")).toBe("nomor_hp_whatsapp");
    expect(sanitizeFieldKey("123 Kode")).toBe("f_123_kode");
    expect(sanitizeFieldKey("   ")).toBe("field");
  });
});

describe("buildDynamicZodSchema", () => {
  it("menerima payload valid untuk semua 8 tipe field", () => {
    const schema = buildDynamicZodSchema(sampleFields);
    const parsed = schema.safeParse({
      full_phone: "+62 812-3456-7890",
      work_email: "",
      graduation_year: "2024",
      division: "eng",
      bio: "",
      birth_date: "2000-05-12",
      nickname: "Budi",
      agree_terms: true,
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.graduation_year).toBe(2024);
      expect(parsed.data.work_email).toBeUndefined();
    }
  });

  it("menolak field wajib yang kosong, opsi select tidak valid, dan checkbox false", () => {
    const schema = buildDynamicZodSchema(sampleFields);
    const parsed = schema.safeParse({
      full_phone: "abc",
      graduation_year: "bukan_angka",
      division: "invalid_option",
      nickname: "ab",
      agree_terms: false,
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const paths = parsed.error.issues.map((i) => i.path[0]);
      expect(paths).toContain("full_phone");
      expect(paths).toContain("graduation_year");
      expect(paths).toContain("division");
      expect(paths).toContain("nickname");
      expect(paths).toContain("agree_terms");
    }
  });
});

describe("getMissingRequiredFields", () => {
  it("mengembalikan seluruh field wajib jika profil Google user baru masih kosong", () => {
    const missing = getMissingRequiredFields(sampleFields, null);
    expect(missing.map((f) => f.key)).toEqual([
      "full_phone",
      "graduation_year",
      "division",
      "nickname",
      "agree_terms",
    ]);
  });

  it("mengembalikan hanya field wajib yang belum lengkap ketika terisi sebagian", () => {
    const missing = getMissingRequiredFields(sampleFields, {
      full_phone: "081234567890",
      graduation_year: 2025,
      division: "design",
      nickname: "Andi",
      agree_terms: false,
    });
    expect(missing.map((f) => f.key)).toEqual(["agree_terms"]);
  });

  it("mengembalikan array kosong jika seluruh field wajib sudah lengkap", () => {
    const missing = getMissingRequiredFields(sampleFields, {
      full_phone: "081234567890",
      graduation_year: 2025,
      division: "eng",
      nickname: "Andi",
      agree_terms: true,
    });
    expect(missing).toEqual([]);
  });
});
