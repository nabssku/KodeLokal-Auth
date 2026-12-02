import { describe, expect, it } from "vitest";
import { toPublicApp, validateRedirectUri } from "../app-service";

describe("app-service", () => {
  it("toPublicApp tidak memuat secret", () => {
    const client = {
      clientId: "cid",
      clientSecret: "RAHASIA-HASH",
      name: "X",
      redirectUris: ["https://a.test/cb"],
      createdAt: new Date(),
    } as unknown as Parameters<typeof toPublicApp>[0];
    const json = JSON.stringify(toPublicApp(client, null));
    expect(json).not.toMatch(/secret/i);
    expect(json).not.toContain("RAHASIA-HASH");
  });
  it("validateRedirectUri", () => {
    expect(() => validateRedirectUri("https://a.test/cb")).not.toThrow();
    expect(() => validateRedirectUri("http://localhost:3000/cb")).not.toThrow();
    expect(() => validateRedirectUri("http://a.test/cb")).toThrow();
    expect(() => validateRedirectUri("bukan url")).toThrow();
  });
});
