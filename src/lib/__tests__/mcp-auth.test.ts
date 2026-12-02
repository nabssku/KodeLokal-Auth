import { describe, expect, it } from "vitest";
import {
  generateToken,
  hasScope,
  hashToken,
  isTokenUsable,
  parseBearer,
} from "../mcp-auth";

const future = new Date(Date.now() + 86_400_000);
const past = new Date(Date.now() - 1000);

describe("mcp-auth", () => {
  const { token, hash, prefix } = generateToken();
  const row = { tokenHash: hash, expiresAt: future, revokedAt: null };

  it("token valid", () => {
    expect(token.startsWith("klmcp_")).toBe(true);
    expect(prefix).toBe(token.slice(0, 14));
    expect(isTokenUsable(row, hashToken(token))).toBe(true);
  });
  it("token salah / tidak ada ditolak", () => {
    expect(isTokenUsable(row, hashToken("klmcp_salah"))).toBe(false);
    expect(isTokenUsable(undefined, hash)).toBe(false);
  });
  it("kedaluwarsa ditolak", () => {
    expect(isTokenUsable({ ...row, expiresAt: past }, hash)).toBe(false);
  });
  it("dicabut ditolak", () => {
    expect(isTokenUsable({ ...row, revokedAt: new Date() }, hash)).toBe(false);
  });
  it("scope", () => {
    expect(hasScope(["apps:read", "apps:write"], "apps:write")).toBe(true);
    expect(hasScope(["apps:read", "apps:write"], "apps:destructive")).toBe(false);
  });
  it("parseBearer", () => {
    expect(parseBearer(`Bearer ${token}`)).toBe(token);
    expect(parseBearer("Bearer abc")).toBeNull();
    expect(parseBearer(null)).toBeNull();
  });
});
