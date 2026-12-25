import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "casamento_sessao";
export const SESSION_DAYS = 60;

const sign = (payload: string, secret: string) =>
  createHmac("sha256", secret).update(payload).digest("base64url");

const digest = (value: string) => createHash("sha256").update(value).digest();

export function createSessionToken(secret: string, now = Date.now()): string {
  const expiresAt = String(now + SESSION_DAYS * 86_400_000);
  return `${expiresAt}.${sign(expiresAt, secret)}`;
}

export function isValidSessionToken(token: string | undefined, secret: string, now = Date.now()) {
  if (!token || !secret) return false;
  const [expiresAt, signature, ...rest] = token.split(".");
  if (!expiresAt || !signature || rest.length > 0) return false;
  if (!/^\d+$/.test(expiresAt) || Number(expiresAt) <= now) return false;
  return timingSafeEqual(digest(signature), digest(sign(expiresAt, secret)));
}

export function passwordMatches(input: string, expected: string): boolean {
  if (!expected) return false;
  return timingSafeEqual(digest(input), digest(expected));
}

export type AuthConfig = { password: string; secret: string } | { problem: string };

const MIN_PASSWORD_LENGTH = 10;
const MIN_SECRET_LENGTH = 32;

export function readAuthConfig(env: Record<string, string | undefined> = process.env): AuthConfig {
  const password = env.APP_PASSWORD ?? "";
  const secret = env.SESSION_SECRET ?? "";
  if (!password || !secret) return { problem: "APP_PASSWORD e SESSION_SECRET precisam estar configuradas." };
  if (env.NODE_ENV === "production") {
    if (password.length < MIN_PASSWORD_LENGTH) {
      return { problem: `APP_PASSWORD precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.` };
    }
    if (secret.length < MIN_SECRET_LENGTH || secret.startsWith("dev-")) {
      return { problem: `SESSION_SECRET precisa ter pelo menos ${MIN_SECRET_LENGTH} caracteres aleatórios.` };
    }
  }
  return { password, secret };
}
