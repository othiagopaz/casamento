"use client";

import { ChevronDown, ChevronUp, Pencil, Plus, Star, X } from "lucide-react";
import { useState } from "react";

import { Badge, Button, Card, EmptyState, ErrorNote, IconButton, Input, PageHeader, Select } from "@/components/ui";
import type { Doc } from "@/lib/collections";
import { cn, formatDate } from "@/lib/format";
import { useDocActions } from "@/lib/use-doc-actions";

import { LookDialog } from "./look-dialog";
import { makeupProductResultKey } from "./schema";

type StepDoc = Doc<"makeupSteps">;
type LookDoc = Doc<"makeupLooks">;

type Tab = "diario" | "necessaire";

export function MakeupView({ steps, looks, today }: { steps: StepDoc[]; looks: LookDoc[]; today: string }) {
  const [tab, setTab] = useState<Tab>("diario");
  const [editing, setEditing] = useState<LookDoc | "new" | null>(null);

  return (
    <>
      <PageHeader
        title="Maquiagem"
        description="Anote cada make que você fizer para lembrar o que funcionou até o grande dia."
      >
        <Button variant="primary" onClick={() => setEditing("new")}>
          <Plus className="size-4" />
          Registrar make
        </Button>
      </PageHeader>

      <div role="tablist" className="mb-5 inline-flex rounded-xl border border-line bg-surface p-1">
        {(
          [
            ["diario", `Diário (${looks.length})`],
            ["necessaire", "Nécessaire"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={cn(
              "h-9 rounded-lg px-4 text-sm",
              tab === value ? "bg-accent-soft font-medium text-accent-strong" : "text-muted hover:text-ink",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "diario" ? (
        <Diary steps={steps} looks={looks} onEdit={setEditing} />
      ) : (
        <Kit steps={steps} />
      )}

      <LookDialog
        key={editing === null ? "closed" : editing === "new" ? "new" : editing.id}
        editing={editing}
        steps={steps}
        previous={looks[0] ?? null}
        today={today}
        onClose={() => setEditing(null)}
      />
    </>
  );
}

function Diary({ steps, looks, onEdit }: { steps: StepDoc[]; looks: LookDoc[]; onEdit: (look: LookDoc) => void }) {
  if (looks.length === 0) {
    return (
      <EmptyState title="Nenhuma make registrada">
        Toque em “Registrar make” depois de se maquiar e anote os produtos usados.
      </EmptyState>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {looks.map((look) => {
        const used = steps.filter((step) => (look.picks[step.id]?.length ?? 0) > 0);
        return (
          <Card key={look.id} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-xl first-letter:uppercase">{formatDate(look.date)}</h2>
                {look.title ? <p className="text-[15px] text-muted">{look.title}</p> : null}
                <Badge
                  tone={look.result === "approved" ? "accent" : look.result === "rejected" ? "danger" : "neutral"}
                  className="mt-2"
                >
                  {look.result === "approved" ? "Aprovado" : look.result === "rejected" ? "Reprovado" : "Não avaliado"}
                </Badge>
              </div>
              <Button size="sm" onClick={() => onEdit(look)}>
                <Pencil className="size-3.5" />
                Editar
              </Button>
            </div>
            {look.rating > 0 ? (
              <p className="mt-2 flex gap-0.5" aria-label={`Nota ${look.rating} de 5`}>
                {[1, 2, 3, 4, 5].map((value) => (
                  <Star
                    key={value}
                    className={cn("size-4", value <= look.rating ? "fill-gold text-gold" : "text-line")}
                  />
                ))}
              </p>
            ) : null}
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
              {used.map((step) => (
                <div key={step.id} className="min-w-0">
                  <dt className="text-xs text-muted">{step.name}</dt>
                  <dd className="mt-1 flex flex-col gap-1.5">
                    {look.picks[step.id].map((productName) => {
                      const result = look.productResults[makeupProductResultKey(step.id, productName)] ?? "unrated";
                      return (
                        <div key={productName} className="flex min-w-0 items-center justify-between gap-2">
                          <span className="min-w-0 truncate text-sm font-medium">{productName}</span>
                          <Badge
                            tone={result === "approved" ? "accent" : result === "rejected" ? "danger" : "neutral"}
                          >
                            {result === "approved" ? "Aprovado" : result === "rejected" ? "Reprovado" : "Não avaliado"}
                          </Badge>
                        </div>
                      );
                    })}
                  </dd>
                </div>
              ))}
            </dl>
            {look.notes ? <p className="mt-4 text-sm whitespace-pre-line text-muted">{look.notes}</p> : null}
          </Card>
        );
      })}
    </div>
  );
}

function Kit({ steps }: { steps: StepDoc[] }) {
  const actions = useDocActions();
  const [newStep, setNewStep] = useState("");

  const swap = (index: number, direction: -1 | 1) => {
    const current = steps[index];
    const neighbor = steps[index + direction];
    if (!current || !neighbor) return;
    actions.update("makeupSteps", current.id, { order: neighbor.order }, () =>
      actions.update("makeupSteps", neighbor.id, { order: current.order }),
    );
  };

  return (
    <>
      <p className="mb-4 max-w-prose text-sm text-muted">
        As etapas aparecem nesta ordem na hora de registrar uma make. Em cada uma, guarde os produtos que você tem.
      </p>
      <ErrorNote error={actions.error} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {steps.map((step, index) => (
          <StepCard
            key={step.id}
            step={step}
            position={index + 1}
            canMoveUp={index > 0}
            canMoveDown={index < steps.length - 1}
            onMove={(direction) => swap(index, direction)}
          />
        ))}
      </div>
      <form
        className="mt-6 flex max-w-md gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!newStep.trim()) return;
          actions.create(
            "makeupSteps",
            { name: newStep, order: Math.max(0, ...steps.map((step) => step.order)) + 1 },
            () => setNewStep(""),
          );
        }}
      >
        <Input
          value={newStep}
          onChange={(event) => setNewStep(event.target.value)}
          placeholder="Nova etapa (ex.: Máscara de cílios)"
          aria-label="Nova etapa"
        />
        <Button type="submit" disabled={actions.pending}>
          <Plus className="size-4" />
          Adicionar
        </Button>
      </form>
    </>
  );
}

function StepCard({
  step,
  position,
  canMoveUp,
  canMoveDown,
  onMove,
}: {
  step: StepDoc;
  position: number;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (direction: -1 | 1) => void;
}) {
  const actions = useDocActions();
  const [newProduct, setNewProduct] = useState("");

  return (
    <Card className="flex flex-col p-4">
      <div className="flex items-center justify-between gap-1">
        <h3 className="min-w-0 truncate font-medium">
          <span className="mr-1.5 text-muted tabular-nums">{position}.</span>
          {step.name}
        </h3>
        <div className="flex shrink-0">
          <IconButton label="Mover para cima" disabled={!canMoveUp} onClick={() => onMove(-1)} className="size-8">
            <ChevronUp className="size-4" />
          </IconButton>
          <IconButton label="Mover para baixo" disabled={!canMoveDown} onClick={() => onMove(1)} className="size-8">
            <ChevronDown className="size-4" />
          </IconButton>
        </div>
      </div>

      <ul className="mt-3 flex flex-col gap-2">
        {step.products.map((product) => (
          <li key={product.id} className="flex min-w-0 items-center gap-1.5">
            <span className="min-w-0 flex-1 truncate text-sm">{product.name}</span>
            <Select
              value={product.availability}
              onChange={(event) =>
                actions.update("makeupSteps", step.id, {
                  products: step.products.map((other) =>
                    other.id === product.id
                      ? { ...other, availability: event.target.value as typeof product.availability }
                      : other,
                  ),
                })
              }
              disabled={actions.pending}
              aria-label={`Você tem ${product.name}?`}
              className="h-9 w-32 shrink-0 px-2 text-xs"
            >
              <option value="unknown">Sem resposta</option>
              <option value="have">Tenho</option>
              <option value="not-have">Não tenho</option>
            </Select>
            <IconButton
              label={`Remover ${product.name}`}
              disabled={actions.pending}
              onClick={() =>
                actions.update("makeupSteps", step.id, {
                  products: step.products.filter((other) => other.id !== product.id),
                })
              }
              className="size-9"
            >
              <X className="size-3.5" />
            </IconButton>
          </li>
        ))}
      </ul>

      <form
        className="mt-auto flex gap-2 pt-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!newProduct.trim()) return;
          actions.update(
            "makeupSteps",
            step.id,
            { products: [...step.products, { id: crypto.randomUUID(), name: newProduct }] },
            () => setNewProduct(""),
          );
        }}
      >
        <Input
          value={newProduct}
          onChange={(event) => setNewProduct(event.target.value)}
          placeholder="Adicionar produto"
          aria-label={`Adicionar produto em ${step.name}`}
          className="h-9 text-sm"
        />
        <Button type="submit" size="sm" className="h-9" disabled={actions.pending} aria-label="Adicionar produto">
          <Plus className="size-3.5" />
        </Button>
      </form>
      <ErrorNote error={actions.error} />
      {step.products.length === 0 ? (
        <button
          type="button"
          className="mt-2 self-start text-xs text-danger underline-offset-4 hover:underline"
          onClick={() => {
            if (window.confirm(`Excluir a etapa ${step.name}?`)) actions.remove("makeupSteps", step.id);
          }}
        >
          Excluir etapa
        </button>
      ) : null}
    </Card>
  );
}
