"use client";

import { useState } from "react";

import { Button, ErrorNote, Field, Input } from "@/components/ui";
import { useDocActions } from "@/lib/use-doc-actions";

import { SETTINGS_ID, type Settings } from "./schema";

export function SettingsForm({ settings }: { settings: Settings }) {
  const actions = useDocActions();
  const [form, setForm] = useState({
    partner1: settings.partner1,
    partner2: settings.partner2,
    weddingDate: settings.weddingDate,
    guestEstimate: settings.guestEstimate === null ? "" : String(settings.guestEstimate),
  });
  const [saved, setSaved] = useState(false);
  const set = (key: keyof typeof form, value: string) => {
    setSaved(false);
    setForm((current) => ({ ...current, [key]: value }));
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        actions.upsert(
          "settings",
          SETTINGS_ID,
          {
            partner1: form.partner1,
            partner2: form.partner2,
            weddingDate: form.weddingDate,
            guestEstimate: form.guestEstimate === "" ? null : Number(form.guestEstimate),
          },
          () => setSaved(true),
        );
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field label="Noiva / noivo">
          <Input value={form.partner1} onChange={(event) => set("partner1", event.target.value)} />
        </Field>
        <Field label="Noiva / noivo">
          <Input value={form.partner2} onChange={(event) => set("partner2", event.target.value)} />
        </Field>
      </div>
      <Field label="Data do casamento">
        <Input type="date" value={form.weddingDate} onChange={(event) => set("weddingDate", event.target.value)} />
      </Field>
      <Field
        label="Número de convidados para os cálculos"
        hint="Usado nos orçamentos com preço por convidado. Deixe vazio para usar o tamanho da lista."
      >
        <Input
          value={form.guestEstimate}
          onChange={(event) => set("guestEstimate", event.target.value.replace(/\D/g, ""))}
          inputMode="numeric"
          className="w-28 tabular-nums"
        />
      </Field>
      <ErrorNote error={actions.error} />
      <div className="flex items-center gap-3">
        <Button type="submit" variant="primary" disabled={actions.pending}>
          {actions.pending ? "Salvando…" : "Salvar"}
        </Button>
        {saved ? <span className="text-sm text-accent-strong">Salvo.</span> : null}
      </div>
    </form>
  );
}
