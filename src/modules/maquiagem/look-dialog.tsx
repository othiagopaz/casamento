"use client";

import { Star } from "lucide-react";
import { useState, useTransition } from "react";

import { Dialog, DialogActions } from "@/components/dialog";
import { Button, ErrorNote, Field, Input, Select, Textarea } from "@/components/ui";
import { createDoc, deleteDoc, updateDoc } from "@/lib/actions";
import type { Doc } from "@/lib/collections";
import { cn } from "@/lib/format";

type StepDoc = Doc<"makeupSteps">;
type LookDoc = Doc<"makeupLooks">;

const OTHER = "__outro__";

export function LookDialog({
  editing,
  steps,
  previous,
  today,
  onClose,
}: {
  editing: LookDoc | "new" | null;
  steps: StepDoc[];
  previous: LookDoc | null;
  today: string;
  onClose: () => void;
}) {
  const existing = editing !== null && editing !== "new" ? editing : null;
  const startingPoint = existing ?? previous;
  const [date, setDate] = useState(existing?.date ?? today);
  const [title, setTitle] = useState(existing?.title ?? "");
  const [picks, setPicks] = useState<Record<string, string>>(startingPoint?.picks ?? {});
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [result, setResult] = useState(existing?.result ?? "unrated");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const resolvedPick = (stepId: string) =>
    (picks[stepId] === OTHER ? (typed[stepId] ?? "") : (picks[stepId] ?? "")).trim();

  const save = () =>
    startTransition(async () => {
      const finalPicks: Record<string, string> = {};
      for (const step of steps) {
        const pick = resolvedPick(step.id);
        if (!pick) continue;
        finalPicks[step.id] = pick;
        const known = step.products.some((product) => product.name.toLowerCase() === pick.toLowerCase());
        if (!known) {
          const added = await updateDoc("makeupSteps", step.id, {
            products: [...step.products, { id: crypto.randomUUID(), name: pick, availability: "unknown" }],
          });
          if (!added.ok) return setError(added.error);
        }
      }
      const data = { date, title, picks: finalPicks, rating, result, notes };
      const saved = existing
        ? await updateDoc("makeupLooks", existing.id, data)
        : await createDoc("makeupLooks", data);
      if (!saved.ok) return setError(saved.error);
      onClose();
    });

  return (
    <Dialog open={editing !== null} onClose={onClose} title={existing ? "Editar make" : "Registrar make"}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="Data">
            <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
          </Field>
          <Field label="Nome (opcional)">
            <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Teste 1, jantar…" />
          </Field>
        </div>

        <Field label="Resultado do teste">
          <Select value={result} onChange={(event) => setResult(event.target.value as typeof result)}>
            <option value="unrated">Ainda não avaliado</option>
            <option value="approved">Aprovado</option>
            <option value="rejected">Reprovado</option>
          </Select>
        </Field>

        <fieldset>
          <legend className="text-[13px] font-medium text-muted">Produtos usados, na ordem</legend>
          {!existing && previous ? (
            <p className="mt-1 text-xs text-muted">Já veio preenchido com a sua última make. Troque só o que mudou.</p>
          ) : null}
          <ol className="mt-3 flex flex-col gap-2.5">
            {steps.map((step, index) => {
              const value = picks[step.id] ?? "";
              const isListed = step.products.some((product) => product.name === value);
              return (
                <li key={step.id} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-2">
                  <span className="truncate text-[15px]">
                    <span className="mr-1.5 text-muted tabular-nums">{index + 1}.</span>
                    {step.name}
                  </span>
                  <div className="flex flex-col gap-1.5">
                    <Select
                      value={value}
                      onChange={(event) => setPicks({ ...picks, [step.id]: event.target.value })}
                      aria-label={`Produto para ${step.name}`}
                      className={cn("h-9 text-sm", !value && "text-muted")}
                    >
                      <option value="">Não usei</option>
                      {step.products.map((product) => (
                        <option key={product.id} value={product.name}>
                          {product.name}
                        </option>
                      ))}
                      {value && value !== OTHER && !isListed ? <option value={value}>{value}</option> : null}
                      <option value={OTHER}>Outro produto…</option>
                    </Select>
                    {value === OTHER ? (
                      <Input
                        value={typed[step.id] ?? ""}
                        onChange={(event) => setTyped({ ...typed, [step.id]: event.target.value })}
                        placeholder="Qual produto?"
                        aria-label={`Novo produto para ${step.name}`}
                        autoFocus
                        className="h-9 text-sm"
                      />
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
          {steps.length === 0 ? (
            <p className="mt-2 text-sm text-muted">Cadastre as etapas na aba Nécessaire primeiro.</p>
          ) : null}
        </fieldset>

        <div>
          <p className="text-[13px] font-medium text-muted">Como ficou?</p>
          <div className="mt-1.5 flex gap-1">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                aria-label={`Nota ${value}`}
                aria-pressed={rating === value}
                onClick={() => setRating(rating === value ? 0 : value)}
                className="rounded-lg p-1.5"
              >
                <Star className={cn("size-6", value <= rating ? "fill-gold text-gold" : "text-line")} />
              </button>
            ))}
          </div>
        </div>

        <Field label="Anotações">
          <Textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={3}
            placeholder="O que deu certo, o que craquelou, o que mudar na próxima…"
          />
        </Field>

        <ErrorNote error={error} />
        <DialogActions>
          {existing ? (
            <Button
              variant="danger"
              className="mr-auto"
              disabled={pending}
              onClick={() => {
                if (!window.confirm("Excluir esta make do diário?")) return;
                startTransition(async () => {
                  const removed = await deleteDoc("makeupLooks", existing.id);
                  if (!removed.ok) return setError(removed.error);
                  onClose();
                });
              }}
            >
              Excluir
            </Button>
          ) : null}
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? "Salvando…" : "Salvar"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
