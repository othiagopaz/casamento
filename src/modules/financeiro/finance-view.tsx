"use client";

import { ArrowLeftRight, Check, ChevronDown, CircleAlert, Pencil, Plus } from "lucide-react";
import { useState } from "react";

import { Segmented } from "@/components/segmented";
import { Badge, Button, Card, EmptyState, ErrorNote, PageHeader, Stat } from "@/components/ui";
import { cn, formatDate, formatDecimalInput, formatMoney, formatMonth, plural } from "@/lib/format";
import { useDocActions } from "@/lib/use-doc-actions";

import {
  END_OF_TIME,
  type Flow,
  asIfAllDone,
  balancesOn,
  buildCashflow,
  recordDone,
  entryMonth,
  monthOf,
  payingFunds,
  paymentMonth,
  transferMonth,
} from "./cashflow";
import {
  type EntryDoc,
  type FundDoc,
  FundDialog,
  JOINT_OWNER,
  type PaymentDoc,
  RecordDialog,
  type RecordEditing,
  type RecordKind,
  type TransferDoc,
  kindLabels,
} from "./finance-dialogs";
import { buildSettlement } from "./settlement";

type Tab = "meses" | "lancamentos";

/** What the cards at the top show: where things stand today, or how they end if every plan comes true. */
type Scenario = "today" | "done";

type LedgerRecord = {
  id: string;
  date: string;
  month: string;
  createdAt: string;
  kind: RecordKind;
  label: string;
  overdue: boolean;
  /** Still a plan: it has not moved the cash yet. */
  pending: boolean;
  /** Set on a planned contribution or transfer whose day has come: marks it as made. */
  settle: (() => void) | null;
  title: string;
  fund: string;
  amount: number;
  edit: RecordEditing;
};

const ROW =
  "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 lg:grid-cols-[minmax(11rem,1.5fr)_repeat(4,minmax(0,1fr))]";

export function FinanceView({
  funds,
  entries,
  payments,
  transfers,
  today,
  untilMonth,
  partners,
}: {
  funds: FundDoc[];
  entries: EntryDoc[];
  payments: PaymentDoc[];
  transfers: TransferDoc[];
  today: string;
  untilMonth: string;
  partners: [string, string];
}) {
  const actions = useDocActions();
  const currentMonth = monthOf(today);
  const [tab, setTab] = useState<Tab>("meses");
  const [scenario, setScenario] = useState<Scenario>("today");
  const [openMonth, setOpenMonth] = useState<string | null>(currentMonth);
  const [record, setRecord] = useState<RecordEditing>(null);
  const [fundEditing, setFundEditing] = useState<FundDoc | "new" | null>(null);

  if (funds.length === 0) {
    const [first, second] = partners;
    return (
      <>
        <PageHeader
          title="Financeiro"
          description="Acompanhe quanto vocês já guardaram e como o caixa fica em cada mês até o casamento."
        />
        <EmptyState title="Comece pelas caixinhas">
          <p className="mx-auto max-w-prose">
            Cada caixinha guarda os aportes de uma pessoa e pode render juros. Depois é só lançar os aportes e
            as saídas previstas de cada mês.
          </p>
          <Button
            variant="primary"
            className="mt-4"
            disabled={actions.pending}
            onClick={() =>
              actions.create("funds", { name: first, owner: first, order: 1 }, () =>
                actions.create("funds", { name: second, owner: second, order: 2 }),
              )
            }
          >
            <Plus className="size-4" />
            Criar caixinhas: {first} e {second}
          </Button>
          <div className="mt-3">
            <ErrorNote error={actions.error} />
          </div>
        </EmptyState>
      </>
    );
  }

  const datedEntries = entries.map((entry) => ({ ...entry, done: recordDone(entry) }));
  const datedTransfers = transfers.map((transfer) => ({ ...transfer, done: recordDone(transfer) }));
  const ledger = { funds, entries: datedEntries, payments, transfers: datedTransfers };
  const planned = datedEntries.filter((entry) => entry.kind === "contribution" && !entry.done);
  const plannedLate = planned.filter((entry) => entry.date < today);
  const allDone = scenario === "done";
  const settlement = buildSettlement({
    funds,
    ...(allDone ? asIfAllDone(ledger) : ledger),
    date: allDone ? END_OF_TIME : today,
    sharedOwner: JOINT_OWNER,
  });
  const settlementMoved = settlement?.people.some(
    (person) => person.paid || person.sent || person.received || person.contributed,
  );
  const stillOwed = settlement?.owes ? Math.max(0, settlement.owes.amount - settlement.owes.planned) : 0;
  const fundOf = (owner: string) => funds.find((fund) => fund.owner.trim() === owner)?.id ?? "";
  const months = buildCashflow({ ...ledger, currentMonth, untilMonth });
  const balances = balancesOn(ledger, today);
  const inHand = [...balances.values()].reduce((sum, fund) => sum + fund.balance, 0);
  const unpaid = payments.filter((payment) => !payment.paid);
  const overdue = unpaid.filter((payment) => payment.dueDate < today);
  const lastMonth = months.at(-1);
  const finalBalances = new Map(lastMonth?.funds.map((fund) => [fund.fundId, fund.closing]));
  const shownTotal = allDone ? (lastMonth?.closing ?? 0) : inHand;
  const firstShortfall = months.find((month) => month.month >= currentMonth && month.closing < 0);
  const fundNames = new Map(funds.map((fund) => [fund.id, fund.name]));

  const fundIds = funds.map((fund) => fund.id);
  const paidFromLabel = (payment: PaymentDoc) => {
    const paying = payingFunds(payment, fundIds);
    if (paying.length === 1) return fundNames.get(paying[0]) ?? "";
    const names = paying.map((fundId) => fundNames.get(fundId)).join(" + ");
    return paying.length === fundIds.length ? "Dividida entre todas" : `Dividida: ${names}`;
  };

  const records: LedgerRecord[] = [
    ...datedEntries.map((entry) => {
      const waiting = entry.kind === "contribution" && !entry.done;
      const late = waiting && entry.date < today;
      const label =
        entry.kind === "interest"
          ? kindLabels.interest
          : entry.done
            ? "Aporte feito"
            : late
              ? "Aporte em atraso"
              : "Aporte previsto";
      return {
        id: entry.id,
        date: entry.date,
        month: entryMonth(entry, currentMonth),
        createdAt: entry.createdAt,
        kind: entry.kind,
        label,
        overdue: late,
        pending: waiting,
        settle:
          waiting && entry.date <= today ? () => actions.update("fundEntries", entry.id, { done: true }) : null,
        title: entry.note || label,
        fund: fundNames.get(entry.fundId) ?? "Caixinha excluída",
        amount: entry.amount,
        edit: { mode: "entry", doc: entry } as const,
      };
    }),
    ...datedTransfers.map((transfer) => {
      const waiting = !transfer.done;
      const late = waiting && transfer.date < today;
      const label = transfer.done
        ? "Transferência feita"
        : late
          ? "Transferência em atraso"
          : "Transferência prevista";
      return {
        id: transfer.id,
        date: transfer.date,
        month: transferMonth(transfer, currentMonth),
        createdAt: transfer.createdAt,
        kind: "transfer" as const,
        label,
        overdue: late,
        pending: waiting,
        settle:
          waiting && transfer.date <= today ? () => actions.update("transfers", transfer.id, { done: true }) : null,
        title: transfer.note || label,
        fund: `${fundNames.get(transfer.fromFundId) ?? "Caixinha excluída"} → ${fundNames.get(transfer.toFundId) ?? "Caixinha excluída"}`,
        amount: transfer.amount,
        edit: { mode: "transfer", doc: transfer } as const,
      };
    }),
    ...payments.map((payment) => ({
      id: payment.id,
      date: payment.dueDate,
      month: paymentMonth(payment, currentMonth),
      createdAt: payment.createdAt,
      kind: "payment" as const,
      label: payment.paid ? "Saída paga" : payment.dueDate < today ? "Saída em atraso" : "Saída prevista",
      overdue: !payment.paid && payment.dueDate < today,
      pending: !payment.paid,
      settle: null,
      title: payment.description,
      fund: paidFromLabel(payment),
      amount: payment.amount,
      edit: { mode: "payment", doc: payment } as const,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  const editingFund = fundEditing !== null && fundEditing !== "new" ? fundEditing : null;

  return (
    <>
      <PageHeader
        title="Financeiro"
        description="Quanto há em cada caixinha e como o caixa fica mês a mês com os aportes, os juros e as saídas previstas."
      >
        <Button variant="primary" onClick={() => setRecord({ mode: "new", kind: "contribution" })}>
          <Plus className="size-4" />
          Lançar
        </Button>
      </PageHeader>

      <Segmented
        label="Cenário"
        value={scenario}
        onChange={setScenario}
        options={[
          ["today", "Hoje"],
          ["done", "Tudo realizado"],
        ]}
        className="mb-3"
      />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <Card className="divide-y divide-line overflow-hidden">
          <div className="px-4 py-3">
            <p className="text-xs font-medium tracking-wide text-muted uppercase">
              {allDone ? "Em caixa com tudo realizado" : "Em caixa hoje"}
            </p>
            <p className={cn("mt-1 font-display text-3xl tabular-nums", shownTotal < 0 && "text-danger")}>
              {formatMoney(shownTotal)}
            </p>
            {allDone ? (
              <p className="mt-1 text-xs text-muted">
                Como fica{lastMonth ? ` em ${formatMonth(lastMonth.month).toLowerCase()}` : ""} se todos os
                aportes, transferências e saídas lançados acontecerem, já com os juros previstos.
              </p>
            ) : planned.length > 0 ? (
              <p className="mt-1 text-xs text-muted">
                Mais {formatMoney(planned.reduce((sum, entry) => sum + entry.amount, 0))} em{" "}
                {plural(planned.length, "aporte previsto", "aportes previstos")}
                {plannedLate.length > 0 ? (
                  <span className="font-medium text-danger">, {plannedLate.length} em atraso</span>
                ) : null}
              </p>
            ) : null}
          </div>
          {funds.map((fund) => {
            const balance = balances.get(fund.id);
            const shown = allDone ? (finalBalances.get(fund.id) ?? 0) : (balance?.balance ?? 0);
            return (
              <button
                key={fund.id}
                type="button"
                onClick={() => setFundEditing(fund)}
                aria-label={`Editar caixinha ${fund.name}`}
                className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-paper"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{fund.name}</span>
                  <span className="block text-xs text-muted">
                    {fund.owner && fund.owner !== fund.name ? `${fund.owner} · ` : ""}
                    {fund.monthlyRate > 0
                      ? `Rende ${formatDecimalInput(fund.monthlyRate)}% ao mês`
                      : "Sem juros previstos"}
                    {!allDone && balance && balance.interest > 0
                      ? ` · ${formatMoney(balance.interest)} de juros até hoje`
                      : ""}
                  </span>
                </span>
                <span className={cn("shrink-0 font-medium tabular-nums", shown < 0 && "text-danger")}>
                  {formatMoney(shown)}
                </span>
                <Pencil className="size-4 shrink-0 text-muted" />
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setFundEditing("new")}
            className="flex h-10 w-full items-center gap-1.5 px-4 text-left text-sm text-muted hover:bg-paper hover:text-ink"
          >
            <Plus className="size-4" />
            Nova caixinha
          </button>
        </Card>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
          <Stat
            label="Ainda a pagar"
            value={
              <span className="text-lg sm:text-2xl">
                {formatMoney(unpaid.reduce((sum, payment) => sum + payment.amount, 0))}
              </span>
            }
            detail={
              unpaid.length === 0
                ? "Nenhuma saída prevista"
                : overdue.length > 0
                  ? `${plural(unpaid.length, "saída", "saídas")}, ${overdue.length} em atraso`
                  : plural(unpaid.length, "saída prevista", "saídas previstas")
            }
          />
          {lastMonth ? (
            <Stat
              label="Sobra no fim"
              value={
                <span className={cn("text-lg sm:text-2xl", lastMonth.closing < 0 && "text-danger")}>
                  {formatMoney(lastMonth.closing)}
                </span>
              }
              detail={`Previsão para ${formatMonth(lastMonth.month).toLowerCase()}`}
            />
          ) : null}
        </div>
      </div>

      {firstShortfall ? (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          <span>
            Em {formatMonth(firstShortfall.month).toLowerCase()} o caixa não cobre as saídas: faltam{" "}
            <strong className="font-medium">{formatMoney(-firstShortfall.closing)}</strong>.
          </span>
        </p>
      ) : null}

      {settlement && settlementMoved ? (
        <Card className="mt-3 px-4 py-3">
          <p className="text-xs font-medium tracking-wide text-muted uppercase">
            {allDone ? "O que cada um paga e aporta, com tudo realizado" : "O que cada um já pagou e aportou"}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {settlement.people.map((person) => (
              <div key={person.owner} className="min-w-0">
                <p className="truncate text-sm font-medium">{person.owner}</p>
                <p className="mt-1.5 text-xs text-muted">{allDone ? "Paga" : "Pagou"}</p>
                <p className="font-display text-xl tabular-nums sm:text-2xl">{formatMoney(person.total)}</p>
                {person.sent || person.received ? (
                  <p className="text-xs text-muted">
                    {formatMoney(person.paid)} em saídas
                    {person.sent ? ` + ${formatMoney(person.sent)} que ${allDone ? "repassa" : "repassou"}` : ""}
                    {person.received
                      ? ` − ${formatMoney(person.received)} que ${allDone ? "recebe" : "recebeu"}`
                      : ""}
                  </p>
                ) : null}
                <p className="mt-2 text-xs text-muted">{allDone ? "Aporta" : "Aportou"}</p>
                <p className="tabular-nums">{formatMoney(person.contributed)}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 border-t border-line pt-3 text-sm">
            {settlement.owes ? (
              <>
                {allDone ? "Mesmo com tudo realizado, para" : "Para"} ficar meio a meio,{" "}
                <strong className="font-medium">{settlement.owes.from}</strong> {allDone ? "ainda passa" : "passa"}{" "}
                <strong className="font-medium">{formatMoney(settlement.owes.amount)}</strong> para{" "}
                <strong className="font-medium">{settlement.owes.to}</strong>.
                {settlement.owes.planned > 0
                  ? ` ${formatMoney(settlement.owes.planned)} já estão em transferências previstas.`
                  : ""}
              </>
            ) : allDone ? (
              "Com tudo realizado, vocês ficam quites: cada um paga a mesma parte."
            ) : (
              "Vocês estão quites: cada um pagou a mesma parte."
            )}
          </p>
          {settlement.owes && stillOwed > 0 ? (
            <Button
              className="mt-3"
              onClick={() =>
                settlement.owes &&
                setRecord({
                  mode: "new",
                  kind: "transfer",
                  preset: {
                    amount: stillOwed,
                    fromFundId: fundOf(settlement.owes.from),
                    toFundId: fundOf(settlement.owes.to),
                    note: allDone ? "Acerto do que falta" : "Acerto do que já foi pago",
                  },
                })
              }
            >
              <ArrowLeftRight className="size-4" />
              Lançar transferência
            </Button>
          ) : null}
          <p className="mt-2 text-xs text-muted">
            {allDone
              ? "Conta todas as saídas, transferências e aportes lançados, feitos ou previstos. Os aportes aparecem só para acompanhar."
              : "O acerto conta as saídas já pagas pelas caixinhas de cada um e as transferências já feitas entre vocês. Os aportes feitos aparecem só para acompanhar."}
          </p>
        </Card>
      ) : null}

      <ErrorNote error={actions.error} />

      <Segmented
        label="Visão"
        value={tab}
        onChange={setTab}
        options={[
          ["meses", "Mês a mês"],
          ["lancamentos", `Lançamentos (${records.length})`],
        ]}
        className="mt-6 mb-4"
      />

      {tab === "meses" ? (
        <>
          <Card className="divide-y divide-line overflow-hidden">
            <div
              className={cn(
                ROW,
                "hidden px-4 py-2 text-right text-xs font-medium tracking-wide text-muted uppercase lg:grid",
              )}
            >
              <span className="text-left">Mês</span>
              <span>Aportes</span>
              <span>Juros</span>
              <span>Saídas</span>
              <span>Saldo no fim</span>
            </div>
            {months.map((month) => {
              const open = openMonth === month.month;
              const monthRecords = open ? records.filter((item) => item.month === month.month) : [];
              return (
                <div key={month.month}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenMonth(open ? null : month.month)}
                    className={cn(ROW, "w-full px-4 py-3 text-left hover:bg-paper")}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <ChevronDown
                        className={cn("size-4 shrink-0 text-muted transition-transform", open && "rotate-180")}
                      />
                      <span className="truncate font-medium">{formatMonth(month.month)}</span>
                      {month.month === currentMonth ? <Badge tone="accent">atual</Badge> : null}
                    </span>
                    <FlowCells flow={month} strong />
                  </button>
                  {open ? (
                    <div className="border-t border-line bg-paper/60 px-4 py-3">
                      {funds.length > 1
                        ? month.funds.map((fundFlow) => (
                            <div key={fundFlow.fundId} className={cn(ROW, "py-1.5 text-sm")}>
                              <span className="truncate pl-6 text-muted">{fundNames.get(fundFlow.fundId)}</span>
                              <FlowCells flow={fundFlow} />
                            </div>
                          ))
                        : null}
                      {monthRecords.length > 0 ? (
                        <Card className="mt-2 divide-y divide-line overflow-hidden">
                          {monthRecords.map((item) => (
                            <RecordRow
                              key={item.id}
                              record={item}
                              busy={actions.pending}
                              onOpen={() => setRecord(item.edit)}
                            />
                          ))}
                        </Card>
                      ) : (
                        <p className="mt-1 pl-6 text-sm text-muted">Nenhum lançamento neste mês.</p>
                      )}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </Card>
          <p className="mt-2 text-xs text-muted">
            Toque num mês para ver cada caixinha e os lançamentos. Juros marcados como previstos são calculados
            pela taxa da caixinha sobre o saldo do começo do mês. Aporte, transferência ou saída em atraso, ainda
            sem marcar como feito ou pago, conta no mês atual.
          </p>
        </>
      ) : records.length === 0 ? (
        <EmptyState title="Nenhum lançamento ainda">
          Toque em “Lançar” para registrar um aporte, os juros do mês, uma saída ou uma transferência entre
          caixinhas.
        </EmptyState>
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {records.map((item) => (
            <RecordRow key={item.id} record={item} busy={actions.pending} onOpen={() => setRecord(item.edit)} />
          ))}
        </Card>
      )}

      <RecordDialog
        key={record === null ? "record-closed" : record.mode === "new" ? "record-new" : record.doc.id}
        editing={record}
        funds={funds}
        today={today}
        onClose={() => setRecord(null)}
      />
      <FundDialog
        key={fundEditing === null ? "fund-closed" : fundEditing === "new" ? "fund-new" : fundEditing.id}
        editing={fundEditing}
        owners={partners}
        nextOrder={Math.max(0, ...funds.map((fund) => fund.order)) + 1}
        inUse={
          editingFund !== null &&
          (entries.some((entry) => entry.fundId === editingFund.id) ||
            payments.some(
              (payment) => payment.fundId === editingFund.id || payment.fundIds.includes(editingFund.id),
            ) ||
            transfers.some(
              (transfer) => transfer.fromFundId === editingFund.id || transfer.toFundId === editingFund.id,
            ))
        }
        onClose={() => setFundEditing(null)}
      />
    </>
  );
}

function flowSummary(flow: Flow): string {
  const parts: string[] = [];
  if (flow.contributions) parts.push(`+${formatMoney(flow.contributions)} em aportes${plannedNote(flow)}`);
  if (flow.interest) {
    parts.push(`+${formatMoney(flow.interest)} de juros${flow.projectedInterest ? " (previstos)" : ""}`);
  }
  if (flow.transfers) parts.push(`${signed(flow.transfers)} de transferência${transferNote(flow)}`);
  if (flow.outflows) parts.push(`−${formatMoney(flow.outflows)} em saídas`);
  return parts.join(" · ") || "Sem movimento";
}

const signed = (value: number) => `${value < 0 ? "−" : "+"}${formatMoney(Math.abs(value))}`;

const transferNote = (flow: Flow) => (flow.plannedTransfers ? " (prevista)" : "");

function plannedNote(flow: Flow): string {
  if (!flow.plannedContributions) return "";
  return flow.plannedContributions === flow.contributions
    ? " (previstos)"
    : ` (${formatMoney(flow.plannedContributions)} previstos)`;
}

function FlowCells({ flow, strong = false }: { flow: Flow; strong?: boolean }) {
  return (
    <>
      <span className="hidden text-right tabular-nums lg:block">
        {flow.contributions ? formatMoney(flow.contributions) : "—"}
        {flow.plannedContributions ? (
          <span className="block text-xs text-muted">{plannedNote(flow).trim().replace(/[()]/g, "")}</span>
        ) : null}
      </span>
      <span className="hidden text-right tabular-nums lg:block">
        {flow.interest ? formatMoney(flow.interest) : "—"}
        {flow.projectedInterest ? <span className="block text-xs text-muted">previstos</span> : null}
      </span>
      <span className="hidden text-right tabular-nums lg:block">
        {flow.outflows ? `−${formatMoney(flow.outflows)}` : "—"}
      </span>
      <span className={cn("text-right tabular-nums", strong && "font-medium", flow.closing < 0 && "text-danger")}>
        {formatMoney(flow.closing)}
        {flow.transfers ? (
          <span className="hidden text-xs font-normal text-muted lg:block">
            {signed(flow.transfers)} de transferência
            {transferNote(flow)}
          </span>
        ) : null}
      </span>
      <span className="col-span-2 pl-6 text-xs text-muted lg:hidden">{flowSummary(flow)}</span>
    </>
  );
}

function RecordRow({ record, busy, onOpen }: { record: LedgerRecord; busy: boolean; onOpen: () => void }) {
  const details = [formatDate(record.date, "short"), record.fund];
  const plain = record.title === record.label;
  const sign = record.kind === "payment" ? "−" : record.kind === "transfer" ? "" : "+";
  return (
    <div className="flex items-center bg-surface">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left hover:bg-paper"
      >
        <span className="min-w-0 flex-1">
          <span className={cn("block truncate font-medium", plain && record.overdue && "text-danger")}>
            {record.title}
          </span>
          <span className="block text-xs text-muted">
            {plain ? null : (
              <span className={cn(record.overdue && "font-medium text-danger")}>{record.label} · </span>
            )}
            {details.join(" · ")}
          </span>
        </span>
        <span className={cn("shrink-0 tabular-nums", record.pending && "text-muted")}>
          {sign}
          {formatMoney(record.amount)}
        </span>
      </button>
      {record.settle ? (
        <button
          type="button"
          onClick={record.settle}
          disabled={busy}
          aria-label={`Marcar como feito: ${record.title}`}
          className="mr-3 flex h-9 min-w-9 shrink-0 items-center justify-center gap-1 rounded-lg border border-line px-2 text-xs font-medium text-accent-strong hover:bg-accent-soft disabled:opacity-50"
        >
          <Check className="size-4" />
          <span className="hidden sm:inline">Feito</span>
        </button>
      ) : null}
    </div>
  );
}
