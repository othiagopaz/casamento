"use client";

import { Plus, Star } from "lucide-react";
import { useState, useTransition } from "react";

import { Dialog, DialogActions } from "@/components/dialog";
import { Button, ErrorNote, Field, Input, Select, Textarea } from "@/components/ui";
import { createDoc, deleteDoc, updateDoc } from "@/lib/actions";
import type { Doc } from "@/lib/collections";
import { cn } from "@/lib/format";
import { makeupProductResultKey, type MakeupResult } from "./schema";

type StepDoc = Doc<"makeupSteps">;
type LookDoc = Doc<"makeupLooks">;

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
  const [picks, setPicks] = useState<Record<string, string[]>>(startingPoint?.picks ?? {});
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [productResults, setProductResults] = useState<Record<string, MakeupResult>>(existing?.productResults ?? {});
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [result, setResult] = useState(existing?.result ?? "unrated");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const toggleProduct = (stepId: string, productName: string) => {
    setPicks((current) => {
      const selected = current[stepId] ?? [];
      const next = selected.includes(productName)
        ? selected.filter((name) => name !== productName)
        : [...selected, productName];
      return { ...current, [stepId]: next };
    });
  };

  const addTypedProduct = (step: StepDoc) => {
    const name = (typed[step.id] ?? "").trim();
    if (!name) return;
    const canonicalName = step.products.find((product) => product.name.toLowerCase() === name.toLowerCase())?.name ?? name;
    setPicks((current) => {
      const selected = current[step.id] ?? [];
      return selected.some((product) => product.toLowerCase() === canonicalName.toLowerCase())
        ? current
        : { ...current, [step.id]: [...selected, canonicalName] };
    });
    setTyped((current) => ({ ...current, [step.id]: "" }));
  };

  const save = () =>
    startTransition(async () => {
      const finalPicks: Record<string, string[]> = {};
      for (const step of steps) {
        const selected = [...new Set((picks[step.id] ?? []).map((name) => name.trim()).filter(Boolean))];
        if (selected.length === 0) continue;
        finalPicks[step.id] = selected;
        const addedProducts = selected
          .filter((name) => !step.products.some((product) => product.name.toLowerCase() === name.toLowerCase()))
          .map((name) => ({ id: crypto.randomUUID(), name, availability: "unknown" as const }));
        if (addedProducts.length > 0) {
          const added = await updateDoc("makeupSteps", step.id, {
            products: [...step.products, ...addedProducts],
          });
          if (!added.ok) return setError(added.error);
        }
      }
      const finalProductResults = Object.fromEntries(
        Object.entries(finalPicks).flatMap(([stepId, products]) =>
          products.map((product) => {
            const key = makeupProductResultKey(stepId, product);
            return [key, productResults[key] ?? "unrated"];
          }),
        ),
      );
      const data = { date, title, picks: finalPicks, productResults: finalProductResults, rating, result, notes };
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

        <fieldset className="flex flex-col gap-4">
          <legend className="text-[13px] font-medium text-muted">Produtos usados e resultado de cada um</legend>
          {!existing && previous ? (
            <p className="mt-1 text-xs text-muted">Os produtos da sua última make já estão marcados. Ajuste os que mudaram.</p>
          ) : null}
          {steps.map((step, index) => {
            const selected = picks[step.id] ?? [];
            const customProducts = selected.filter(
              (name) => !step.products.some((product) => product.name.toLowerCase() === name.toLowerCase()),
            );
            const productNames = [...step.products.map((product) => product.name), ...customProducts];

            return (
              <section key={step.id} className="min-w-0">
                <h3 className="mb-2 truncate text-sm font-medium">
                  <span className="mr-1.5 text-muted tabular-nums">{index + 1}.</span>
                  {step.name}
                </h3>
                <div className="flex flex-col gap-2">
                  {productNames.map((productName) => {
                    const isSelected = selected.some((name) => name.toLowerCase() === productName.toLowerCase());
                    const key = makeupProductResultKey(step.id, productName);
                    return (
                      <div key={key} className="grid grid-cols-[minmax(0,1fr)_9rem] items-center gap-2">
                        <label className="flex min-h-10 min-w-0 items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleProduct(step.id, productName)}
                            className="size-4 shrink-0 accent-accent"
                          />
                          <span className="min-w-0 truncate">{productName}</span>
                        </label>
                        {isSelected ? (
                          <Select
                            value={productResults[key] ?? "unrated"}
                            onChange={(event) =>
                              setProductResults({ ...productResults, [key]: event.target.value as MakeupResult })
                            }
                            aria-label={`Resultado de ${productName} em ${step.name}`}
                            className="h-9 px-2 text-xs"
                          >
                            <option value="unrated">Não avaliado</option>
                            <option value="approved">Aprovado</option>
                            <option value="rejected">Reprovado</option>
                          </Select>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2 flex gap-2">
                  <Input
                    value={typed[step.id] ?? ""}
                    onChange={(event) => setTyped({ ...typed, [step.id]: event.target.value })}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        addTypedProduct(step);
                      }
                    }}
                    placeholder="Adicionar outro produto"
                    aria-label={`Outro produto para ${step.name}`}
                    className="h-9 text-sm"
                  />
                  <Button type="button" size="sm" className="h-9" onClick={() => addTypedProduct(step)}>
                    <Plus className="size-3.5" />
                    Adicionar
                  </Button>
                </div>
              </section>
            );
          })}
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
