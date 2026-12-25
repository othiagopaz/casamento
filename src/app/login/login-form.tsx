"use client";

import { useActionState } from "react";

import { Button, ErrorNote, Field, Input } from "@/components/ui";

import { login } from "./actions";

export function LoginForm({ returnTo }: { returnTo: string }) {
  const [state, action, pending] = useActionState(login, null);

  return (
    <form action={action} className="mt-8 flex flex-col gap-4">
      <input type="hidden" name="voltar" value={returnTo} />
      <Field label="Senha">
        <Input name="senha" type="password" autoComplete="current-password" autoFocus required />
      </Field>
      <ErrorNote error={state?.error ?? null} />
      <Button type="submit" variant="primary" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
