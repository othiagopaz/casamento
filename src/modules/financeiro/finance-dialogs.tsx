"use client";

import { useState } from "react";

import { Dialog, DialogActions } from "@/components/dialog";
import { Button, ErrorNote, Field, Input, Select } from "@/components/ui";
import type { Doc } from "@/lib/collections";
import { formatDecimalInput, parseDecimal } from "@/lib/format";
import { useDocActions } from "@/lib/use-doc-actions";

import { payingFunds, shiftDateByMonths } from "./cashflow";
import { SPLIT_BETWEEN_FUNDS } from "./schema";
import { Segmented } from "./segmented";

export type FundDoc = Doc<"funds">;
export type EntryDoc = Doc<"fundEntries">;
export type PaymentDoc = Doc<"payments">;

export type RecordKind = "contribution" | "interest" | "payment";

export type RecordEditing =
  | { mode: "new"; kind: RecordKind }
  | { mode: "entry"; doc: EntryDoc }
  | { mode: "payment"; doc: PaymentDoc }
  | null;

export const kindLabels: Record<RecordKind, string> = {
  contribution: "Aporte",
  interest: "Juros",
  payment: "Saída",
};

const MAX_REPEAT = 36;

export const JOINT_OWNER = "Os dois";

export function RecordDialog({
  editing,
  funds,
  today,
  onClose,
}: {
  editing: RecordEditing;
  funds: FundDoc[];
  today: string;
  onClose: () => void;
}) {
  const actions = useDocActions();
  const entry = editing?.mode === "entry" ? editing.doc : null;
  const payment = editing?.mode === "payment" ? editing.doc : null;
  const isNew = editing?.mode === "new";

  const [kind, setKind] = useState<RecordKind>(
    entry?.kind ?? (payment ? "payment" : editing?.mode === "new" ? editing.kind : "contribution"),
  );
  const [amount, setAmount] = useState(formatDecimalInput(entry?.amount ?? payment?.amount ?? null));
  const [date, setDate] = useState(entry?.date ?? payment?.dueDate ?? today);
  const [fundId, setFundId] = useState(entry?.fundId ?? payment?.fundId ?? "");
  const [text, setText] = useState(entry?.note ?? payment?.description ?? "");
  const [paid, setPaid] = useState(payment?.paid ?? false);
  const [payFrom, setPayFrom] = useState<string[]>(() => {
    const fundIds = funds.map((fund) => fund.id);
    if (payment) return payingFunds(payment, fundIds);
    return fundIds.length === 1 ? fundIds : [];
  });
  const [repeat, setRepeat] = useState("1");
  const [formError, setFormError] = useState<string | null>(null);

  const knownFund = funds.some((fund) => fund.id === fundId);
  const entryFundId = knownFund ? fundId : funds.length === 1 ? funds[0].id : "";
  const paymentFunds = {
    fundIds: funds.map((fund) => fund.id).filter((id) => payFrom.includes(id)),
    fundId: payFrom.length === 1 ? payFrom[0] : SPLIT_BETWEEN_FUNDS,
  };
  const canRepeat = isNew && (kind === "contribution" || (kind === "payment" && !paid));
  const dateLabel =
    kind === "contribution"
      ? "Data do aporte"
      : kind === "interest"
        ? "Data em que os juros entraram"
        : paid
          ? "Quando foi paga"
          : "Quando sai do caixa";

  const save = () => {
    const value = parseDecimal(amount);
    if (value === null || value <= 0) {
      setFormError("Informe um valor maior que zero.");
      return;
    }
    if (kind === "payment" && paymentFunds.fundIds.length === 0) {
      setFormError("Marque de qual caixinha a saída sai.");
      return;
    }
    setFormError(null);

    if (entry) {
      actions.update("fundEntries", entry.id, { fundId: entryFundId, date, amount: value, note: text }, onClose);
      return;
    }
    if (payment) {
      actions.update(
        "payments",
        payment.id,
        { description: text, amount: value, dueDate: date, ...paymentFunds, paid },
        onClose,
      );
      return;
    }

    const count = canRepeat ? Math.min(Math.max(Math.round(Number(repeat)) || 1, 1), MAX_REPEAT) : 1;
    const createFrom = (index: number) => {
      if (index >= count) {
        onClose();
        return;
      }
      const when = shiftDateByMonths(date, index);
      const next = () => createFrom(index + 1);
      if (kind === "payment") {
        const description = count > 1 ? `${text.trim()} (${index + 1}/${count})` : text;
        actions.create(
          "payments",
          { description, amount: value, dueDate: when, ...paymentFunds, paid },
          next,
        );
      } else {
        actions.create("fundEntries", { fundId: entryFundId, kind, date: when, amount: value, note: text }, next);
      }
    };
    createFrom(0);
  };

  const remove = () => {
    if (entry && window.confirm(`Excluir este lançamento de ${kindLabels[entry.kind].toLowerCase()}?`)) {
      actions.remove("fundEntries", entry.id, onClose);
    }
    if (payment && window.confirm(`Excluir a saída ${payment.description}?`)) {
      actions.remove("payments", payment.id, onClose);
    }
  };

  return (
    <Dialog
      open={editing !== null}
      onClose={onClose}
      title={isNew ? "Novo lançamento" : `Editar ${kindLabels[kind].toLowerCase()}`}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        {isNew ? (
          <Segmented
            label="Tipo de lançamento"
            value={kind}
            onChange={setKind}
            options={[
              ["contribution", "Aporte"],
              ["interest", "Juros"],
              ["payment", "Saída"],
            ]}
            className="flex"
          />
        ) : null}

        {kind === "payment" ? (
          <Field label="O que é">
            <Input
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Ex.: sinal do buffet"
              maxLength={100}
              required
            />
          </Field>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Valor">
            <Input
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              inputMode="decimal"
              placeholder="R$"
              className="tabular-nums"
              autoFocus
              required
            />
          </Field>
          <Field label={dateLabel}>
            <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
          </Field>
        </div>

        {kind === "payment" ? (
          <label className="flex items-start gap-3 rounded-lg border border-line px-3 py-2.5">
            <input
              type="checkbox"
              checked={paid}
              onChange={(event) => setPaid(event.target.checked)}
              className="mt-0.5 size-5 shrink-0 accent-accent"
            />
            <span>
              <span className="block text-[15px] font-medium">Já foi paga</span>
              <span className="block text-xs text-muted">
                Marque para uma saída que já aconteceu: ela desconta do que há em caixa hoje. Sem marcar, é uma
                previsão.
              </span>
            </span>
          </label>
        ) : null}

        {kind === "payment" ? (
          <div role="group" aria-labelledby="pay-from-label" className="flex flex-col gap-1.5">
            <span id="pay-from-label" className="text-[13px] font-medium text-muted">
              {paid ? "De qual caixinha saiu" : "De qual caixinha sai"}
            </span>
            <div className="divide-y divide-line rounded-lg border border-line">
              {funds.map((fund) => (
                <label key={fund.id} className="flex min-h-11 items-center gap-3 px-3 py-2">
                  <input
                    type="checkbox"
                    checked={payFrom.includes(fund.id)}
                    onChange={(event) => {
                      setFormError(null);
                      setPayFrom(
                        event.target.checked ? [...payFrom, fund.id] : payFrom.filter((id) => id !== fund.id),
                      );
                    }}
                    className="size-5 shrink-0 accent-accent"
                  />
                  <span className="min-w-0 flex-1 truncate text-[15px]">{fund.name}</span>
                  {fund.owner && fund.owner !== fund.name ? (
                    <span className="shrink-0 text-xs text-muted">{fund.owner}</span>
                  ) : null}
                </label>
              ))}
            </div>
            <span className="text-xs text-muted">
              Marque mais de uma para dividir o valor igualmente entre elas.
            </span>
          </div>
        ) : (
          <Field
            label="Caixinha"
            hint={
              kind === "interest"
                ? "Lance aqui o que a caixinha rendeu de verdade. No mês lançado, esse valor vale no lugar da previsão."
                : undefined
            }
          >
            <Select value={entryFundId} onChange={(event) => setFundId(event.target.value)} required>
              <option value="" disabled>
                Escolha a caixinha
              </option>
              {funds.map((fund) => (
                <option key={fund.id} value={fund.id}>
                  {fund.name}
                </option>
              ))}
            </Select>
          </Field>
        )}

        {kind !== "payment" ? (
          <Field label="Observação">
            <Input value={text} onChange={(event) => setText(event.target.value)} maxLength={200} />
          </Field>
        ) : null}

        {canRepeat ? (
          <Field
            label="Repetir por quantos meses"
            hint={
              kind === "payment"
                ? "1 lança só esta saída. Use mais para parcelas: o mesmo valor em cada mês seguinte."
                : "1 lança só este aporte. Use mais para um aporte que se repete todo mês."
            }
          >
            <Input
              value={repeat}
              onChange={(event) => setRepeat(event.target.value.replace(/\D/g, ""))}
              inputMode="numeric"
              className="w-24 tabular-nums"
            />
          </Field>
        ) : null}

        <ErrorNote error={formError ?? actions.error} />
        <DialogActions>
          {isNew ? null : (
            <Button variant="danger" className="mr-auto" disabled={actions.pending} onClick={remove}>
              Excluir
            </Button>
          )}
          <Button type="submit" variant="primary" disabled={actions.pending}>
            {actions.pending ? "Salvando…" : "Salvar"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function FundDialog({
  editing,
  owners,
  nextOrder,
  inUse,
  onClose,
}: {
  editing: FundDoc | "new" | null;
  owners: string[];
  nextOrder: number;
  inUse: boolean;
  onClose: () => void;
}) {
  const existing = editing !== null && editing !== "new" ? editing : null;
  const actions = useDocActions();
  const [name, setName] = useState(existing?.name ?? "");
  const [owner, setOwner] = useState(existing?.owner ?? "");
  const ownerOptions = [...new Set([...owners, JOINT_OWNER, owner].filter(Boolean))];
  const [rate, setRate] = useState(existing?.monthlyRate ? formatDecimalInput(existing.monthlyRate) : "");

  return (
    <Dialog open={editing !== null} onClose={onClose} title={existing ? "Editar caixinha" : "Nova caixinha"}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const data = { name, owner, monthlyRate: parseDecimal(rate) ?? 0 };
          if (existing) actions.update("funds", existing.id, data, onClose);
          else actions.create("funds", { ...data, order: nextOrder }, onClose);
        }}
      >
        <Field label="Nome" hint="Ex.: o banco ou a aplicação onde o dinheiro está.">
          <Input value={name} onChange={(event) => setName(event.target.value)} autoFocus required />
        </Field>
        <Field label="De quem é">
          <Select value={owner} onChange={(event) => setOwner(event.target.value)}>
            <option value="">Sem dono definido</option>
            {ownerOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Quanto rende por mês (%)"
          hint="Serve para prever os juros dos próximos meses sobre o saldo da caixinha. Deixe vazio se não rende."
        >
          <Input
            value={rate}
            onChange={(event) => setRate(event.target.value)}
            inputMode="decimal"
            placeholder="Ex.: 0,9"
            className="w-32 tabular-nums"
          />
        </Field>
        {existing && inUse ? (
          <p className="text-sm text-muted">
            Para excluir esta caixinha, apague antes os lançamentos que estão nela.
          </p>
        ) : null}
        <ErrorNote error={actions.error} />
        <DialogActions>
          {existing && !inUse ? (
            <Button
              variant="danger"
              className="mr-auto"
              disabled={actions.pending}
              onClick={() => {
                if (window.confirm(`Excluir a caixinha ${existing.name}?`)) {
                  actions.remove("funds", existing.id, onClose);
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
