type FundRef = { id: string; monthlyRate: number };
/** `done` only matters for contributions: one that is not done is still a plan. */
export type EntryRef = {
  fundId: string;
  kind: "contribution" | "interest";
  date: string;
  amount: number;
  done: boolean;
};
export type PaymentRef = { fundId: string; fundIds: string[]; dueDate: string; amount: number; paid: boolean };
export type TransferRef = { fromFundId: string; toFundId: string; date: string; amount: number; done: boolean };

export type Ledger = { funds: FundRef[]; entries: EntryRef[]; payments: PaymentRef[]; transfers: TransferRef[] };

/**
 * `plannedContributions` is the part of `contributions` not made yet. `transfers` is what came in
 * minus what left, and `plannedTransfers` the part of it that has not been made yet.
 */
export type Flow = {
  opening: number;
  contributions: number;
  plannedContributions: number;
  interest: number;
  projectedInterest: number;
  transfers: number;
  plannedTransfers: number;
  outflows: number;
  closing: number;
};

export type FundMonth = Flow & { fundId: string };
export type CashMonth = Flow & { month: string; funds: FundMonth[] };

export type FundBalance = {
  contributions: number;
  interest: number;
  transfers: number;
  outflows: number;
  balance: number;
};

const MAX_MONTHS = 600;

export const toCents = (value: number) => Math.round(value * 100);
export const fromCents = (cents: number) => cents / 100;

export const monthOf = (isoDate: string) => isoDate.slice(0, 7);

export function addMonths(month: string, count: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const index = year * 12 + (monthNumber - 1) + count;
  return `${String(Math.floor(index / 12)).padStart(4, "0")}-${String((index % 12) + 1).padStart(2, "0")}`;
}

export function shiftDateByMonths(isoDate: string, count: number): string {
  const month = addMonths(monthOf(isoDate), count);
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const day = Math.min(Number(isoDate.slice(8, 10)), lastDay);
  return `${month}-${String(day).padStart(2, "0")}`;
}

/**
 * Whether a contribution or a transfer has already happened. Records from before this mark existed
 * carry none: they count as done when they were recorded for a day that had already come.
 */
export function recordDone(record: { done: boolean | null; date: string; createdAt: string }): boolean {
  return record.done ?? record.date <= record.createdAt.slice(0, 10);
}

/** The month an entry weighs on: its own, or the current one for a contribution that is overdue and still not made. */
export function entryMonth(
  entry: { kind: "contribution" | "interest"; date: string; done: boolean },
  currentMonth: string,
): string {
  const month = monthOf(entry.date);
  return entry.kind === "interest" || entry.done || month >= currentMonth ? month : currentMonth;
}

/** The month a transfer weighs on: its own, or the current one while it is overdue and still not made. */
export function transferMonth(transfer: { date: string; done: boolean }, currentMonth: string): string {
  const month = monthOf(transfer.date);
  return transfer.done || month >= currentMonth ? month : currentMonth;
}

/** A day after every record: read "up to" it, a ledger gives everything it holds. */
export const END_OF_TIME = "9999-12-31";

/** The same records as if every plan had come true: contributions and transfers made, payments paid. */
export function asIfAllDone({
  entries,
  payments,
  transfers,
}: Pick<Ledger, "entries" | "payments" | "transfers">): Pick<Ledger, "entries" | "payments" | "transfers"> {
  return {
    entries: entries.map((entry) => ({ ...entry, done: true })),
    payments: payments.map((payment) => ({ ...payment, paid: true })),
    transfers: transfers.map((transfer) => ({ ...transfer, done: true })),
  };
}

/** The month a payment weighs on: its own, or the current one while it is overdue and still unpaid. */
export function paymentMonth(payment: { dueDate: string; paid: boolean }, currentMonth: string): string {
  const month = monthOf(payment.dueDate);
  return payment.paid || month >= currentMonth ? month : currentMonth;
}

/**
 * The funds a payment leaves from, in the funds' own order: the ones chosen in `fundIds`,
 * else the single `fundId` of older records, else every fund.
 */
export function payingFunds(payment: { fundId: string; fundIds: string[] }, allFundIds: string[]): string[] {
  const chosen = allFundIds.filter((fundId) => payment.fundIds.includes(fundId));
  if (chosen.length > 0) return chosen;
  return allFundIds.includes(payment.fundId) ? [payment.fundId] : allFundIds;
}

/** How many cents of a payment leave each of its funds: equal parts, the odd cents going to the first ones. */
export function paymentShares(payment: PaymentRef, allFundIds: string[]): [string, number][] {
  const fundIds = payingFunds(payment, allFundIds);
  const cents = toCents(payment.amount);
  const base = Math.floor(cents / fundIds.length);
  const leftover = cents - base * fundIds.length;
  return fundIds.map((fundId, index) => [fundId, base + (index < leftover ? 1 : 0)]);
}

type Movement = {
  contributions: number;
  planned: number;
  interest: number;
  hasInterest: boolean;
  transfers: number;
  plannedTransfers: number;
  outflows: number;
};

const NO_MOVEMENT: Movement = {
  contributions: 0,
  planned: 0,
  interest: 0,
  hasInterest: false,
  transfers: 0,
  plannedTransfers: 0,
  outflows: 0,
};

function sumFlows(flows: Flow[]): Flow {
  const total: Flow = {
    opening: 0,
    contributions: 0,
    plannedContributions: 0,
    interest: 0,
    projectedInterest: 0,
    transfers: 0,
    plannedTransfers: 0,
    outflows: 0,
    closing: 0,
  };
  for (const flow of flows) {
    for (const key of Object.keys(total) as (keyof Flow)[]) total[key] += flow[key];
  }
  return total;
}

const flowFromCents = (flow: Flow): Flow => ({
  opening: fromCents(flow.opening),
  contributions: fromCents(flow.contributions),
  plannedContributions: fromCents(flow.plannedContributions),
  interest: fromCents(flow.interest),
  projectedInterest: fromCents(flow.projectedInterest),
  transfers: fromCents(flow.transfers),
  plannedTransfers: fromCents(flow.plannedTransfers),
  outflows: fromCents(flow.outflows),
  closing: fromCents(flow.closing),
});

/**
 * Month-by-month cash position of every fund.
 * Interest of a month is what was recorded for it; from `currentMonth` on, a month with nothing
 * recorded is projected from the fund's monthly rate over its opening balance.
 * An unpaid payment that is past due still has to leave the cash, so it counts in the current month;
 * the same goes for a contribution or a transfer planned for a past month and not made yet.
 * A transfer only moves money between funds: the total stays the same.
 */
export function buildCashflow({
  funds,
  entries,
  payments,
  transfers,
  currentMonth,
  untilMonth,
}: Ledger & { currentMonth: string; untilMonth: string }): CashMonth[] {
  if (funds.length === 0) return [];

  const fundIds = funds.map((fund) => fund.id);
  const movements = new Map<string, Movement>();
  const months = [currentMonth, untilMonth];

  const movementOf = (fundId: string, month: string) => {
    const key = `${fundId}|${month}`;
    let movement = movements.get(key);
    if (!movement) {
      movement = { ...NO_MOVEMENT };
      movements.set(key, movement);
      months.push(month);
    }
    return movement;
  };

  for (const entry of entries) {
    if (!fundIds.includes(entry.fundId)) continue;
    const movement = movementOf(entry.fundId, entryMonth(entry, currentMonth));
    if (entry.kind === "interest") {
      movement.interest += toCents(entry.amount);
      movement.hasInterest = true;
    } else {
      movement.contributions += toCents(entry.amount);
      if (!entry.done) movement.planned += toCents(entry.amount);
    }
  }
  for (const transfer of transfers) {
    const cents = toCents(transfer.amount);
    const month = transferMonth(transfer, currentMonth);
    for (const [fundId, signed] of [
      [transfer.fromFundId, -cents],
      [transfer.toFundId, cents],
    ] as const) {
      if (!fundIds.includes(fundId)) continue;
      const movement = movementOf(fundId, month);
      movement.transfers += signed;
      if (!transfer.done) movement.plannedTransfers += signed;
    }
  }
  for (const payment of payments) {
    for (const [fundId, cents] of paymentShares(payment, fundIds)) {
      movementOf(fundId, paymentMonth(payment, currentMonth)).outflows += cents;
    }
  }

  const first = months.reduce((a, b) => (a < b ? a : b));
  const last = months.reduce((a, b) => (a > b ? a : b));
  const balances = new Map(fundIds.map((fundId) => [fundId, 0]));
  const result: CashMonth[] = [];

  for (let month = first; month <= last && result.length < MAX_MONTHS; month = addMonths(month, 1)) {
    const fundFlows = funds.map((fund) => {
      const movement = movements.get(`${fund.id}|${month}`) ?? NO_MOVEMENT;
      const opening = balances.get(fund.id) ?? 0;
      const projectedInterest =
        !movement.hasInterest && month >= currentMonth
          ? Math.round((Math.max(0, opening) * fund.monthlyRate) / 100)
          : 0;
      const interest = movement.interest + projectedInterest;
      const closing = opening + movement.contributions + interest + movement.transfers - movement.outflows;
      balances.set(fund.id, closing);
      return {
        fundId: fund.id,
        opening,
        contributions: movement.contributions,
        plannedContributions: movement.planned,
        interest,
        projectedInterest,
        transfers: movement.transfers,
        plannedTransfers: movement.plannedTransfers,
        outflows: movement.outflows,
        closing,
      };
    });
    result.push({
      month,
      ...flowFromCents(sumFlows(fundFlows)),
      funds: fundFlows.map((flow) => ({ fundId: flow.fundId, ...flowFromCents(flow) })),
    });
  }

  return result;
}

/**
 * What each fund holds at the end of `date`: contributions and transfers already made and interest,
 * all dated up to it, minus the payments already paid.
 */
export function balancesOn(
  { funds, entries, payments, transfers }: Ledger,
  date: string,
): Map<string, FundBalance> {
  const fundIds = funds.map((fund) => fund.id);
  const cents = new Map(
    fundIds.map((fundId) => [fundId, { contributions: 0, interest: 0, transfers: 0, outflows: 0 }]),
  );

  for (const entry of entries) {
    const fund = cents.get(entry.fundId);
    if (!fund || entry.date > date) continue;
    if (entry.kind === "interest") fund.interest += toCents(entry.amount);
    else if (entry.done) fund.contributions += toCents(entry.amount);
  }
  for (const transfer of transfers) {
    if (!transfer.done || transfer.date > date) continue;
    const from = cents.get(transfer.fromFundId);
    const to = cents.get(transfer.toFundId);
    if (from) from.transfers -= toCents(transfer.amount);
    if (to) to.transfers += toCents(transfer.amount);
  }
  if (fundIds.length > 0) {
    for (const payment of payments) {
      if (!payment.paid || payment.dueDate > date) continue;
      for (const [fundId, share] of paymentShares(payment, fundIds)) {
        const fund = cents.get(fundId);
        if (fund) fund.outflows += share;
      }
    }
  }

  return new Map(
    [...cents].map(([fundId, fund]) => [
      fundId,
      {
        contributions: fromCents(fund.contributions),
        interest: fromCents(fund.interest),
        transfers: fromCents(fund.transfers),
        outflows: fromCents(fund.outflows),
        balance: fromCents(fund.contributions + fund.interest + fund.transfers - fund.outflows),
      },
    ]),
  );
}
