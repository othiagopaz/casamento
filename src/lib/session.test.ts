import { describe, expect, it } from "vitest";

import { createSessionToken, isValidSessionToken, passwordMatches, readAuthConfig } from "./session";

const SECRET = "a".repeat(40);
const NOW = Date.parse("2026-12-25T12:00:00Z");
const DAY = 86_400_000;

describe("session tokens", () => {
  it("accepts a token it issued", () => {
    expect(isValidSessionToken(createSessionToken(SECRET, NOW), SECRET, NOW + DAY)).toBe(true);
  });

  it("rejects a token after it expires", () => {
    expect(isValidSessionToken(createSessionToken(SECRET, NOW), SECRET, NOW + 61 * DAY)).toBe(false);
  });

  it("rejects a token signed with another secret", () => {
    expect(isValidSessionToken(createSessionToken("b".repeat(40), NOW), SECRET, NOW)).toBe(false);
  });

  it("rejects a token whose expiry was edited", () => {
    const [, signature] = createSessionToken(SECRET, NOW).split(".");
    expect(isValidSessionToken(`${NOW + 9999 * DAY}.${signature}`, SECRET, NOW)).toBe(false);
  });

  it("rejects missing or malformed tokens", () => {
    expect(isValidSessionToken(undefined, SECRET, NOW)).toBe(false);
    expect(isValidSessionToken("", SECRET, NOW)).toBe(false);
    expect(isValidSessionToken("abc", SECRET, NOW)).toBe(false);
    expect(isValidSessionToken("1.2.3", SECRET, NOW)).toBe(false);
  });
});

describe("password", () => {
  it("matches only the exact password", () => {
    expect(passwordMatches("segredo-do-casal", "segredo-do-casal")).toBe(true);
    expect(passwordMatches("segredo-do-casa", "segredo-do-casal")).toBe(false);
    expect(passwordMatches("", "")).toBe(false);
  });
});

describe("auth config", () => {
  it("refuses to work without both variables", () => {
    expect(readAuthConfig({})).toHaveProperty("problem");
    expect(readAuthConfig({ APP_PASSWORD: "x".repeat(12) })).toHaveProperty("problem");
  });

  it("refuses weak or development values in production", () => {
    const production = { NODE_ENV: "production" };
    expect(readAuthConfig({ ...production, APP_PASSWORD: "curta", SESSION_SECRET: SECRET })).toHaveProperty("problem");
    expect(
      readAuthConfig({ ...production, APP_PASSWORD: "x".repeat(12), SESSION_SECRET: `dev-${SECRET}` }),
    ).toHaveProperty("problem");
    expect(readAuthConfig({ ...production, APP_PASSWORD: "x".repeat(12), SESSION_SECRET: SECRET })).toEqual({
      password: "x".repeat(12),
      secret: SECRET,
    });
  });
});
