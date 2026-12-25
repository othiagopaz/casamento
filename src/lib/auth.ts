import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { SESSION_COOKIE, isValidSessionToken, readAuthConfig } from "./session";

export async function isAuthenticated(): Promise<boolean> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const config = readAuthConfig();
  return "secret" in config && isValidSessionToken(token, config.secret);
}

export async function requireSession(): Promise<void> {
  if (!(await isAuthenticated())) redirect("/login");
}
