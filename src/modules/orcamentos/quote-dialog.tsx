"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { Dialog, DialogActions } from "@/components/dialog";
import { Button, ErrorNote, Field, IconButton, Input, Select, Textarea } from "@/components/ui";
import type { Doc } from "@/lib/collections";
import { formatDecimalInput, parseDecimal } from "@/lib/format";
import { useDocActions } from "@/lib/use-doc-actions";

import {
  type QuoteItem,
  type QuoteItemKind,
  type QuoteStatus,
  quoteItemKindLabels,
  quoteItemKinds,
  quoteStatusLabels,
  quoteStatuses,
} from "./schema";

type CategoryDoc = Doc<"quoteCategories">;
type QuoteDoc = Doc<"quotes">;

type ItemDraft = {
  id: string;
  label: string;
  kind: QuoteItemKind;
  amount: string;
  quantity: string;
  note: string;
};

const toDraft = (item: QuoteItem): ItemDraft => ({
  id: item.id,
  label: item.label,
  kind: item.kind,
  amount: formatDecimalInput(item.amount),
  quantity: formatDecimalInput(item.quantity),
  note: item.note,
});

const blankItem = (label = "", kind: QuoteItemKind = "fixed"): ItemDraft => ({
  id: crypto.randomUUID(),
  label,
  kind,
  amount: "",
  quantity: "",
  note: "",
});

function suggestedItems(category: CategoryDoc, siblings: QuoteDoc[]): ItemDraft[] {
  const seen = new Map<string, QuoteItemKind>();
  for (const entry of category.template) seen.set(entry.label, entry.kind);
  for (const quote of siblings) {
    for (const item of quote.items) if (!seen.has(item.label)) seen.set(item.label, item.kind);
  }
  return [...seen.entries()].map(([label, kind]) => blankItem(label, kind));
}

export function QuoteDialog({
  editing,
  category,
  siblings,
  onClose,
}: {
  editing: QuoteDoc | "new" | null;
  category: CategoryDoc;
  siblings: QuoteDoc[];
  onClose: () => void;
}) {
  const existing = editing !== null && editing !== "new" ? editing : null;
  const actions = useDocActions();
  const [supplier, setSupplier] = useState(existing?.supplier ?? "");
  const [status, setStatus] = useState<QuoteStatus>(existing?.status ?? "cotando");
  const [items, setItems] = useState<ItemDraft[]>(() =>
    existing ? existing.items.map(toDraft) : suggestedItems(category, siblings),
  );
  const [quotedTotal, setQuotedTotal] = useState(formatDecimalInput(existing?.quotedTotal ?? null));
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [link, setLink] = useState(existing?.link ?? "");
  const [contact, setContact] = useState(existing?.contact ?? "");

  const patchItem = (id: string, patch: Partial<ItemDraft>) =>
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));

  const save = () => {
    const filledItems = items
      .filter((item) => item.label.trim())
      .map((item) => ({
        id: item.id,
        label: item.label,
        kind: item.kind,
        amount: item.kind === "info" ? null : parseDecimal(item.amount),
        quantity: item.kind === "perUnit" ? parseDecimal(item.quantity) : null,
        note: item.note,
      }));
    const data = {
      categoryId: category.id,
      supplier,
      status,
      items: filledItems,
      quotedTotal: parseDecimal(quotedTotal),
      notes,
      link,
      contact,
    };
    if (existing) actions.update("quotes", existing.id, data, onClose);
    else actions.create("quotes", data, onClose);
  };

  return (
    <Dialog
      open={editing !== null}
      onClose={onClose}
      title={existing ? "Editar orçamento" : `Novo orçamento de ${category.name}`}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <div className="grid grid-cols-[1fr_auto] gap-3">
          <Field label="Fornecedor">
            <Input value={supplier} onChange={(event) => setSupplier(event.target.value)} autoFocus required />
          </Field>
          <Field label="Situação">
            <Select value={status} onChange={(event) => setStatus(event.target.value as QuoteStatus)}>
              {quoteStatuses.map((value) => (
                <option key={value} value={value}>
                  {quoteStatusLabels[value]}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-[13px] font-medium text-muted">Itens do orçamento</legend>
          {items.map((item) => (
            <div key={item.id} className="rounded-xl border border-line p-3">
              <div className="flex items-center gap-2">
                <Input
                  value={item.label}
                  onChange={(event) => patchItem(item.id, { label: event.target.value })}
                  placeholder="Item (ex.: Espaço)"
                  aria-label="Nome do item"
                  className="h-9 font-medium"
                />
                <IconButton
                  label="Remover item"
                  variant="danger"
                  onClick={() => setItems((current) => current.filter((other) => other.id !== item.id))}
                >
                  <Trash2 className="size-4" />
                </IconButton>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <Select
                  value={item.kind}
                  onChange={(event) => patchItem(item.id, { kind: event.target.value as QuoteItemKind })}
                  aria-label="Tipo de valor"
                  className="h-9 w-auto flex-1 text-sm"
                >
                  {quoteItemKinds.map((kind) => (
                    <option key={kind} value={kind}>
                      {quoteItemKindLabels[kind]}
                    </option>
                  ))}
                </Select>
                {item.kind !== "info" ? (
                  <Input
                    value={item.amount}
                    onChange={(event) => patchItem(item.id, { amount: event.target.value })}
                    inputMode="decimal"
                    placeholder="R$"
                    aria-label="Valor"
                    className="h-9 w-28 text-right tabular-nums"
                  />
                ) : null}
                {item.kind === "perUnit" ? (
                  <Input
                    value={item.quantity}
                    onChange={(event) => patchItem(item.id, { quantity: event.target.value })}
                    inputMode="decimal"
                    placeholder="Qtd."
                    aria-label="Quantidade"
                    className="h-9 w-20 text-right tabular-nums"
                  />
                ) : null}
              </div>
              <Input
                value={item.note}
                onChange={(event) => patchItem(item.id, { note: event.target.value })}
                placeholder={item.kind === "info" ? "Ex.: cortesia, incluso, R$ 3 por km" : "Observação (opcional)"}
                aria-label="Observação do item"
                className="mt-2 h-9 text-sm"
              />
            </div>
          ))}
          <Button size="sm" className="self-start" onClick={() => setItems((current) => [...current, blankItem()])}>
            <Plus className="size-3.5" />
            Adicionar item
          </Button>
        </fieldset>

        <Field label="Observações">
          <Textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Contato">
            <Input value={contact} onChange={(event) => setContact(event.target.value)} placeholder="Nome, WhatsApp…" />
          </Field>
          <Field label="Link">
            <Input value={link} onChange={(event) => setLink(event.target.value)} inputMode="url" placeholder="https://" />
          </Field>
        </div>
        <Field
          label="Total anotado (opcional)"
          hint="O total que o fornecedor passou ou que você calculou. Só aparece se for diferente da soma dos itens."
        >
          <Input
            value={quotedTotal}
            onChange={(event) => setQuotedTotal(event.target.value)}
            inputMode="decimal"
            placeholder="R$"
            className="tabular-nums"
          />
        </Field>

        <ErrorNote error={actions.error} />
        <DialogActions>
          {existing ? (
            <Button
              variant="danger"
              className="mr-auto"
              disabled={actions.pending}
              onClick={() => {
                if (window.confirm(`Excluir o orçamento de ${existing.supplier}?`)) {
                  actions.remove("quotes", existing.id, onClose);
                }
              }}
            >
              Excluir
            </Button>
          ) : null}
          <Button type="submit" variant="primary" disabled={actions.pending}>
            {actions.pending ? "Salvando…" : "Salvar"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
