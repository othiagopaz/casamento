import type { Metadata } from "next";

import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { voltar } = await searchParams;
  return (
    <main className="flex min-h-dvh items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <p className="text-center font-display text-4xl">Nosso casamento</p>
        <p className="mt-2 text-center text-[15px] text-muted">Entre com a senha do casal.</p>
        <LoginForm returnTo={typeof voltar === "string" ? voltar : "/"} />
      </div>
    </main>
  );
}
