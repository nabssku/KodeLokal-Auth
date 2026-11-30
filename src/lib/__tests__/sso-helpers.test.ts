import { describe, expect, it } from "vitest";
import { buildAppClaimsPayload } from "../sso-helpers";
import { getContrastForeground, normalizeAccentColor } from "../utils";

describe("buildAppClaimsPayload", () => {
  it("menggunakan role spesifik aplikasi dan profil aplikasi ketika tersedia", () => {
    const claims = buildAppClaimsPayload({
      appRole: "editor",
      defaultRole: "member",
      profileData: { no_hp: "08123456789", instansi: "KodeLokal" },
      globalRole: "user",
    });

    expect(claims).toEqual({
      app_role: "editor",
      app_profile: { no_hp: "08123456789", instansi: "KodeLokal" },
      global_role: "user",
    });
  });

  it("fallback ke defaultRole aplikasi ketika user belum punya role eksplisit", () => {
    const claims = buildAppClaimsPayload({
      appRole: null,
      defaultRole: "student",
      profileData: null,
      globalRole: null,
    });

    expect(claims).toEqual({
      app_role: "student",
      app_profile: {},
      global_role: "user",
    });
  });

  it("fallback ke member jika baik appRole maupun defaultRole kosong", () => {
    const claims = buildAppClaimsPayload({});
    expect(claims.app_role).toBe("member");
    expect(claims.global_role).toBe("user");
  });
});

describe("branding color helpers", () => {
  it("menormalkan warna hex valid dan fallback ke KodeLokal Sky Blue", () => {
    expect(normalizeAccentColor("#EB6E1F")).toBe("#EB6E1F");
    expect(normalizeAccentColor("invalid-css")).toBe("#5BA8DC");
    expect(normalizeAccentColor(null)).toBe("#5BA8DC");
  });

  it("memilih warna teks kontras sesuai luminansi background", () => {
    expect(getContrastForeground("#18181B")).toBe("#ffffff");
    expect(getContrastForeground("#FACC15")).toBe("#0f172a");
  });
});
