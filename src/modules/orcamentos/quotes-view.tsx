"use client";

import { ExternalLink, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Dialog, DialogActions } from "@/components/dialog";
import { Badge, Button, Card, EmptyState, ErrorNote, Field, Input, PageHeader, Select } from "@/components/ui";
import type { Doc } from "@/lib/collections";
import { cn, formatMoney } from "@/lib/format";
import { useDocActions } from "@/lib/use-doc-actions";
import { SETTINGS_ID } from "@/modules/ajustes/schema";

import { QuoteDialog } from "./quote-dialog";
import { type QuoteItem, type QuoteStatus, quoteStatusLabels, quoteStatuses } from "./schema";
import { hasPricedItems, itemTotal, quoteTotal } from "./totals";

type CategoryDoc = Doc<"quoteCategories">;
type QuoteDoc = Doc<"quotes">;

const statusRank: Record<QuoteStatus, number> = { fechado: 0, favorito: 1, cotando: 2, descartado: 3 };
const statusTone = { fechado: "accent", favorito: "gold", cotando: "neutral", descartado: "neutral" } as const;

function describeItem(item: QuoteItem, guestCount: number): string | null {
  if (item.kind === "info") return item.note || null;
  if (item.amount === null) return item.note || null;
  const total = itemTotal(item, guestCount);
  if (item.kind === "perGuest") return `${formatMoney(item.amount)} por convidado`;
  if (item.kind === "perUnit") {
    return total === null
      ? `${formatMoney(item.amount)} por unidade`
      : `${formatMoney(item.amount)} × ${item.quantity} un.`;
  }
  return null;
}

export function QuotesView({
  categories,
  selected,
  quotes,
  guestListSize,
  guestEstimate,
}: {
  categories: CategoryDoc[];
  selected: CategoryDoc | null;
  quotes: QuoteDoc[];
  guestListSize: number;
  guestEstimate: number | null;
}) {
  const router = useRouter();
  const actions = useDocActions();
  const [guestText, setGuestText] = useState(String(guestEstimate ?? guestListSize));
  const [editing, setEditing] = useState<QuoteDoc | "new" | null>(null);
  const [categoryDialog, setCategoryDialog] = useState<"new" | "edit" | null>(null);

  const guestCount = Math.max(0, Math.round(Number(guestText)) || 0);
  const inCategory = quotes.filter((quote) => quote.categoryId === selected?.id);
  const ranked = [...inCategory].sort(
    (a, b) => statusRank[a.status] - statusRank[b.status] || a.createdAt.localeCompare(b.createdAt),
  );

  const saveGuestCount = () => {
    if (guestCount !== (guestEstimate ?? guestListSize)) {
      actions.upsert("settings", SETTINGS_ID, { guestEstimate: guestCount });
    }
  };

  return (
    <>
      <PageHeader
        title="Orçamentos"
        description="Compare os fornecedores de cada categoria e marque quem foi fechado."
      >
        {selected ? (
          <Button variant="primary" onClick={() => setEditing("new")}>
            <Plus className="size-4" />
            Novo orçamento
          </Button>
        ) : null}
      </PageHeader>

      <nav className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {categories.map((category) => {
          const closed = quotes.some((quote) => quote.categoryId === category.id && quote.status === "fechado");
          return (
            <Link
              key={category.id}
              href={`/orcamentos?c=${category.id}`}
              aria-current={category.id === selected?.id ? "page" : undefined}
              className={cn(
                "flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm whitespace-nowrap",
                category.id === selected?.id
                  ? "border-accent bg-accent text-white"
                  : "border-line bg-surface text-muted hover:text-ink",
              )}
            >
              {category.name}
              {closed ? <span aria-label="fechado">✓</span> : null}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setCategoryDialog("new")}
          className="flex h-9 shrink-0 items-center gap-1 rounded-full border border-dashed border-line px-3.5 text-sm text-muted hover:text-ink"
        >
          <Plus className="size-3.5" />
          Categoria
        </button>
      </nav>

      {selected ? (
        <>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm text-muted">
              Calcular para
              <Input
                value={guestText}
                onChange={(event) => setGuestText(event.target.value.replace(/\D/g, ""))}
                onBlur={saveGuestCount}
                inputMode="numeric"
                aria-label="Número de convidados"
                className="h-9 w-20 text-center tabular-nums"
              />
              convidados
              <span className="text-xs max-sm:hidden">(a lista tem {guestListSize})</span>
            </label>
            <Button size="sm" variant="ghost" onClick={() => setCategoryDialog("edit")}>
              <Pencil className="size-3.5" />
              Editar categoria
            </Button>
          </div>
          <ErrorNote error={actions.error} />

          {ranked.length === 0 ? (
            <div className="mt-5">
              <EmptyState title={`Nenhum orçamento de ${selected.name}`}>
                Quando receber o primeiro, toque em “Novo orçamento”.
              </EmptyState>
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
              {ranked.map((quote) => {
                const total = quoteTotal(quote, guestCount);
                const usesGuests = quote.items.some((item) => item.kind === "perGuest" && item.amount !== null);
                const lines = quote.items.filter((item) => item.amount !== null || item.note);
                return (
                  <Card
                    key={quote.id}
                    className={cn(
                      "flex flex-col p-5",
                      quote.status === "fechado" && "border-accent ring-1 ring-accent",
                      quote.status === "descartado" && "opacity-60",
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="truncate font-display text-2xl">{quote.supplier}</h2>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          <Badge tone={statusTone[quote.status]}>{quoteStatusLabels[quote.status]}</Badge>
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        {hasPricedItems(quote) ? (
                          <>
                            <p className="font-display text-2xl tabular-nums">{formatMoney(total)}</p>
                            {usesGuests ? (
                              <p className="text-xs text-muted">para {guestCount} convidados</p>
                            ) : null}
                          </>
                        ) : (
                          <p className="text-sm text-muted">Sem valores</p>
                        )}
                      </div>
                    </div>

                    {lines.length > 0 ? (
                      <dl className="mt-4 flex flex-col divide-y divide-line border-y border-line text-sm">
                        {lines.map((item) => {
                          const value = itemTotal(item, guestCount);
                          const detail = describeItem(item, guestCount);
                          return (
                            <div key={item.id} className="flex items-baseline justify-between gap-4 py-2">
                              <dt className="min-w-0">
                                {item.label}
                                {detail ? <span className="block text-xs text-muted">{detail}</span> : null}
                              </dt>
                              <dd className="shrink-0 tabular-nums">{value === null ? "" : formatMoney(value)}</dd>
                            </div>
                          );
                        })}
                      </dl>
                    ) : null}

                    {quote.quotedTotal !== null && quote.quotedTotal !== total ? (
                      <p className="mt-3 text-xs text-muted">
                        Total anotado: {formatMoney(quote.quotedTotal)}
                      </p>
                    ) : null}
                    {quote.notes ? <p className="mt-3 text-sm whitespace-pre-line text-muted">{quote.notes}</p> : null}
                    {quote.contact ? <p className="mt-2 text-sm text-muted">Contato: {quote.contact}</p> : null}

                    <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
                      <Select
                        value={quote.status}
                        onChange={(event) =>
                          actions.update("quotes", quote.id, { status: event.target.value as QuoteStatus })
                        }
                        disabled={actions.pending}
                        aria-label="Situação"
                        className="h-9 w-auto text-sm"
                      >
                        {quoteStatuses.map((status) => (
                          <option key={status} value={status}>
                            {quoteStatusLabels[status]}
                          </option>
                        ))}
                      </Select>
                      {quote.link ? (
                        <a
                          href={quote.link}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-9 items-center gap-1 px-2 text-sm text-accent-strong underline-offset-4 hover:underline"
                        >
                          <ExternalLink className="size-3.5" />
                          Abrir link
                        </a>
                      ) : null}
                      <Button size="sm" className="ml-auto h-9" onClick={() => setEditing(quote)}>
                        <Pencil className="size-3.5" />
                        Editar
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          <QuoteDialog
            key={editing === null ? "closed" : editing === "new" ? "new" : editing.id}
            editing={editing}
            category={selected}
            siblings={inCategory}
            onClose={() => setEditing(null)}
          />
        </>
      ) : (
        <div className="mt-5">
          <EmptyState title="Crie a primeira categoria">Por exemplo: Local, Buffet, Fotografia.</EmptyState>
        </div>
      )}

      <CategoryDialog
        key={`${categoryDialog}-${selected?.id}`}
        mode={categoryDialog}
        category={categoryDialog === "edit" ? selected : null}
        nextOrder={Math.max(0, ...categories.map((category) => category.order)) + 1}
        quoteCount={inCategory.length}
        onClose={() => setCategoryDialog(null)}
        onCreated={(id) => router.push(`/orcamentos?c=${id}`)}
        onDeleted={() => router.push("/orcamentos")}
      />
    </>
  );
}

function CategoryDialog({
  mode,
  category,
  nextOrder,
  quoteCount,
  onClose,
  onCreated,
  onDeleted,
}: {
  mode: "new" | "edit" | null;
  category: CategoryDoc | null;
  nextOrder: number;
  quoteCount: number;
  onClose: () => void;
  onCreated: (id: string) => void;
  onDeleted: () => void;
}) {
  const actions = useDocActions();
  const [name, setName] = useState(category?.name ?? "");

  return (
    <Dialog open={mode !== null} onClose={onClose} title={category ? "Editar categoria" : "Nova categoria"}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (category) actions.update("quoteCategories", category.id, { name }, onClose);
          else
            actions.create("quoteCategories", { name, order: nextOrder }, (id) => {
              onClose();
              onCreated(id);
            });
        }}
      >
        <Field label="Nome da categoria">
          <Input value={name} onChange={(event) => setName(event.target.value)} autoFocus required />
        </Field>
        <ErrorNote error={actions.error} />
        <DialogActions>
          {category ? (
            <Button
              variant="danger"
              className="mr-auto"
              disabled={actions.pending || quoteCount > 0}
              title={quoteCount > 0 ? "Remova os orçamentos desta categoria antes" : undefined}
              onClick={() => {
                if (window.confirm(`Excluir a categoria ${category.name}?`)) {
                  actions.remove("quoteCategories", category.id, () => {
                    onClose();
                    onDeleted();
                  });
                }
              }}
            >
              Excluir
            </Button>
          ) : null}
          <Button type="submit" variant="primary" disabled={actions.pending}>
            Salvar
          </Button>
        </DialogActions>
        {category && quoteCount > 0 ? (
          <p className="text-xs text-muted">
            Para excluir a categoria, remova antes os orçamentos dela.
          </p>
        ) : null}
      </form>
    </Dialog>
  );
}
