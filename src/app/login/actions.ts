"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  SESSION_COOKIE,
  SESSION_DAYS,
  createSessionToken,
  passwordMatches,
  readAuthConfig,
} from "@/lib/session";

export type LoginState = { error: string } | null;

const FAILED_ATTEMPT_DELAY_MS = 800;

function safeReturnPath(value: FormDataEntryValue | null): string {
  if (typeof value !== "string") return "/";
  return value.startsWith("/") && !value.startsWith("//") && !value.includes("\\") ? value : "/";
}

export async function login(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const config = readAuthConfig();
  if ("problem" in config) {
    console.error(`Login indisponível: ${config.problem}`);
    return { error: "O acesso ainda não foi configurado. Fale com quem cuida do site." };
  }

  const password = formData.get("senha");
  if (typeof password !== "string" || !passwordMatches(password, config.password)) {
    await new Promise((resolve) => setTimeout(resolve, FAILED_ATTEMPT_DELAY_MS));
    return { error: "Senha incorreta." };
  }

  (await cookies()).set(SESSION_COOKIE, createSessionToken(config.secret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
  redirect(safeReturnPath(formData.get("voltar")));
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
