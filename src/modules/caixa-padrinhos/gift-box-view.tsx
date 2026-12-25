"use client";

import { ExternalLink, Plus, X } from "lucide-react";
import { useState } from "react";

import { Dialog, DialogActions } from "@/components/dialog";
import {
  Button,
  Card,
  EmptyState,
  ErrorNote,
  Field,
  IconButton,
  Input,
  PageHeader,
  Stat,
  Textarea,
} from "@/components/ui";
import type { Doc } from "@/lib/collections";
import { cn, formatDecimalInput, formatMoney, parseDecimal, plural } from "@/lib/format";
import { useDocActions } from "@/lib/use-doc-actions";

type ItemDoc = Doc<"giftBoxItems">;
type GroupDoc = Doc<"giftBoxGroups">;

export function GiftBoxView({ items, groups }: { items: ItemDoc[]; groups: GroupDoc[] }) {
  const actions = useDocActions();
  const [editing, setEditing] = useState<ItemDoc | "new" | null>(null);
  const [newGroup, setNewGroup] = useState({ label: "", count: "" });

  const boxCount = groups.reduce((sum, group) => sum + group.count, 0);
  const boxCost = items.reduce((sum, item) => sum + (item.included ? (item.unitCost ?? 0) : 0), 0);
  const unpriced = items.filter((item) => item.included && item.unitCost === null).length;

  return (
    <>
      <PageHeader
        title="Caixa dos padrinhos"
        description="Marque o que entra na caixa para ver o custo por caixa e o total."
      >
        <Button variant="primary" onClick={() => setEditing("new")}>
          <Plus className="size-4" />
          Novo item
        </Button>
      </PageHeader>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Caixas" value={boxCount} />
        <Stat
          label="Custo por caixa"
          value={formatMoney(boxCost)}
          detail={unpriced > 0 ? `${plural(unpriced, "item", "itens")} sem preço` : undefined}
        />
        <Stat label="Total" value={formatMoney(boxCost * boxCount)} className="max-sm:col-span-2" />
      </section>
      <ErrorNote error={actions.error} />

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section>
          <h2 className="mb-2 font-display text-xl">O que vai na caixa</h2>
          {items.length === 0 ? (
            <EmptyState title="Nenhum item ainda">Adicione as ideias para comparar.</EmptyState>
          ) : (
            <Card className="divide-y divide-line">
              {items.map((item) => (
                <div key={item.id} className="flex items-center gap-3 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={item.included}
                    disabled={actions.pending}
                    onChange={(event) => actions.update("giftBoxItems", item.id, { included: event.target.checked })}
                    aria-label={`Incluir ${item.name} na caixa`}
                    className="size-5 shrink-0 accent-accent"
                  />
                  <button
                    type="button"
                    onClick={() => setEditing(item)}
                    className={cn("min-w-0 flex-1 text-left", !item.included && "text-muted")}
                  >
                    <span className="block truncate font-medium">{item.name}</span>
                    {item.note ? <span className="block truncate text-sm text-muted">{item.note}</span> : null}
                  </button>
                  {item.link ? (
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Abrir link de ${item.name}`}
                      className="shrink-0 rounded-lg p-2 text-muted hover:text-ink"
                    >
                      <ExternalLink className="size-4" />
                    </a>
                  ) : null}
                  <span className={cn("shrink-0 tabular-nums", !item.included && "text-muted line-through")}>
                    {item.unitCost === null ? "sem preço" : formatMoney(item.unitCost)}
                  </span>
                </div>
              ))}
            </Card>
          )}
        </section>

        <section>
          <h2 className="mb-2 font-display text-xl">Quem recebe</h2>
          <Card className="divide-y divide-line">
            {groups.map((group) => (
              <GroupRow key={group.id} group={group} />
            ))}
            <form
              className="flex items-center gap-2 p-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (!newGroup.label.trim()) return;
                actions.create(
                  "giftBoxGroups",
                  { label: newGroup.label, count: Math.round(Number(newGroup.count)) || 0 },
                  () => setNewGroup({ label: "", count: "" }),
                );
              }}
            >
              <Input
                value={newGroup.label}
                onChange={(event) => setNewGroup({ ...newGroup, label: event.target.value })}
                placeholder="Novo grupo"
                aria-label="Nome do grupo"
                className="h-9 text-sm"
              />
              <Input
                value={newGroup.count}
                onChange={(event) => setNewGroup({ ...newGroup, count: event.target.value.replace(/\D/g, "") })}
                inputMode="numeric"
                placeholder="Qtd."
                aria-label="Quantidade de caixas"
                className="h-9 w-16 text-center text-sm"
              />
              <Button type="submit" size="sm" className="h-9" disabled={actions.pending} aria-label="Adicionar grupo">
                <Plus className="size-3.5" />
              </Button>
            </form>
          </Card>
        </section>
      </div>

      <ItemDialog
        key={editing === null ? "closed" : editing === "new" ? "new" : editing.id}
        editing={editing}
        onClose={() => setEditing(null)}
      />
    </>
  );
}

function GroupRow({ group }: { group: GroupDoc }) {
  const actions = useDocActions();
  const [count, setCount] = useState(String(group.count));

  return (
    <div className="flex items-center gap-2 px-4 py-2.5">
      <span className="min-w-0 flex-1 truncate text-[15px]">{group.label}</span>
      <Input
        value={count}
        onChange={(event) => setCount(event.target.value.replace(/\D/g, ""))}
        onBlur={() => {
          const next = Math.round(Number(count)) || 0;
          if (next !== group.count) actions.update("giftBoxGroups", group.id, { count: next });
        }}
        inputMode="numeric"
        aria-label={`Quantidade de caixas para ${group.label}`}
        className="h-9 w-16 text-center tabular-nums"
      />
      <IconButton
        label={`Remover grupo ${group.label}`}
        disabled={actions.pending}
        onClick={() => {
          if (window.confirm(`Remover o grupo ${group.label}?`)) actions.remove("giftBoxGroups", group.id);
        }}
      >
        <X className="size-4" />
      </IconButton>
    </div>
  );
}

function ItemDialog({ editing, onClose }: { editing: ItemDoc | "new" | null; onClose: () => void }) {
  const existing = editing !== null && editing !== "new" ? editing : null;
  const actions = useDocActions();
  const [name, setName] = useState(existing?.name ?? "");
  const [unitCost, setUnitCost] = useState(formatDecimalInput(existing?.unitCost ?? null));
  const [link, setLink] = useState(existing?.link ?? "");
  const [note, setNote] = useState(existing?.note ?? "");

  return (
    <Dialog open={editing !== null} onClose={onClose} title={existing ? "Editar item" : "Novo item da caixa"}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const data = { name, unitCost: parseDecimal(unitCost), link, note };
          if (existing) actions.update("giftBoxItems", existing.id, data, onClose);
          else actions.create("giftBoxItems", data, onClose);
        }}
      >
        <Field label="Item">
          <Input value={name} onChange={(event) => setName(event.target.value)} autoFocus required />
        </Field>
        <Field label="Preço por caixa" hint="Quanto este item custa em cada caixa.">
          <Input
            value={unitCost}
            onChange={(event) => setUnitCost(event.target.value)}
            inputMode="decimal"
            placeholder="R$"
            className="tabular-nums"
          />
        </Field>
        <Field label="Link">
          <Input value={link} onChange={(event) => setLink(event.target.value)} inputMode="url" placeholder="https://" />
        </Field>
        <Field label="Observação">
          <Textarea value={note} onChange={(event) => setNote(event.target.value)} rows={2} />
        </Field>
        <ErrorNote error={actions.error} />
        <DialogActions>
          {existing ? (
            <Button
              variant="danger"
              className="mr-auto"
              disabled={actions.pending}
              onClick={() => {
                if (window.confirm(`Excluir ${existing.name}?`)) actions.remove("giftBoxItems", existing.id, onClose);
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
