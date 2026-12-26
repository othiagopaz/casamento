import { describe, expect, it } from "vitest";

import {
  addMonths,
  balancesOn,
  buildCashflow,
  recordDone,
  entryMonth,
  payingFunds,
  paymentMonth,
  shiftDateByMonths,
  transferMonth,
} from "./cashflow";

const ana = { id: "ana", monthlyRate: 1 };
const beto = { id: "beto", monthlyRate: 0 };

const contribution = (fundId: string, date: string, amount: number, done = true) =>
  ({ fundId, kind: "contribution", date, amount, done }) as const;
const interest = (fundId: string, date: string, amount: number) =>
  ({ fundId, kind: "interest", date, amount, done: true }) as const;
const transfer = (fromFundId: string, toFundId: string, date: string, amount: number, done = true) => ({
  fromFundId,
  toFundId,
  date,
  amount,
  done,
});
const payment = (fundId: string, dueDate: string, amount: number, paid = false) => ({
  fundId,
  fundIds: [] as string[],
  dueDate,
  amount,
  paid,
});

describe("month helpers", () => {
  it("moves across years in both directions", () => {
    expect(addMonths("2026-11", 3)).toBe("2027-02");
    expect(addMonths("2027-01", -1)).toBe("2026-12");
    expect(addMonths("2027-06", 0)).toBe("2027-06");
  });

  it("keeps the day when repeating a date and clamps to the end of shorter months", () => {
    expect(shiftDateByMonths("2026-12-05", 1)).toBe("2027-01-05");
    expect(shiftDateByMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(shiftDateByMonths("2027-12-31", 2)).toBe("2028-02-29");
  });
});

describe("buildCashflow", () => {
  it("returns nothing while there are no funds", () => {
    expect(
      buildCashflow({
        funds: [],
        entries: [],
        payments: [],
        transfers: [],
        currentMonth: "2027-01",
        untilMonth: "2027-03",
      }),
    ).toEqual([]);
  });

  it("covers every month from the first record to the horizon, carrying the balance", () => {
    const months = buildCashflow({
      funds: [beto],
      entries: [contribution("beto", "2026-11-10", 1000), contribution("beto", "2027-01-10", 500)],
      payments: [],
      transfers: [],
      currentMonth: "2026-12",
      untilMonth: "2027-02",
    });

    expect(months.map((month) => month.month)).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
    expect(months.map((month) => month.opening)).toEqual([0, 1000, 1000, 1500]);
    expect(months.map((month) => month.closing)).toEqual([1000, 1000, 1500, 1500]);
  });

  it("extends past the horizon when something is dated later", () => {
    const months = buildCashflow({
      funds: [beto],
      entries: [],
      payments: [payment("beto", "2027-05-20", 300)],
      transfers: [],
      currentMonth: "2027-01",
      untilMonth: "2027-02",
    });

    expect(months.at(-1)).toMatchObject({ month: "2027-05", outflows: 300, closing: -300 });
  });

  it("projects interest from the fund rate on the opening balance, from the current month on", () => {
    const months = buildCashflow({
      funds: [ana],
      entries: [contribution("ana", "2026-10-01", 10_000)],
      payments: [],
      transfers: [],
      currentMonth: "2026-12",
      untilMonth: "2027-01",
    });

    expect(months.map((month) => month.interest)).toEqual([0, 0, 100, 101]);
    expect(months.map((month) => month.projectedInterest)).toEqual([0, 0, 100, 101]);
    expect(months.at(-1)?.closing).toBe(10_201);
  });

  it("uses recorded interest instead of the projection in months that have it", () => {
    const months = buildCashflow({
      funds: [ana],
      entries: [
        contribution("ana", "2026-11-01", 10_000),
        interest("ana", "2026-11-30", 80),
        interest("ana", "2026-12-30", 95.5),
      ],
      payments: [],
      transfers: [],
      currentMonth: "2026-12",
      untilMonth: "2027-01",
    });

    expect(months.map((month) => month.interest)).toEqual([80, 95.5, 101.76]);
    expect(months.map((month) => month.projectedInterest)).toEqual([0, 0, 101.76]);
  });

  it("does not project interest on a negative balance", () => {
    const months = buildCashflow({
      funds: [ana],
      entries: [],
      payments: [payment("ana", "2027-01-10", 500)],
      transfers: [],
      currentMonth: "2027-01",
      untilMonth: "2027-02",
    });

    expect(months.map((month) => month.interest)).toEqual([0, 0]);
    expect(months.at(-1)?.closing).toBe(-500);
  });

  it("takes a payment from its fund, or splits it to the cent when none is chosen", () => {
    const [month] = buildCashflow({
      funds: [ana, beto],
      entries: [contribution("ana", "2027-01-05", 1000), contribution("beto", "2027-01-05", 1000)],
      payments: [
        payment("beto", "2027-01-10", 200),
        payment("", "2027-01-15", 100.01),
        payment("caixinha-apagada", "2027-01-20", 50),
      ],
      transfers: [],
      currentMonth: "2027-01",
      untilMonth: "2027-01",
    });

    expect(month.outflows).toBe(350.01);
    expect(month.funds.map((fund) => fund.outflows)).toEqual([75.01, 275]);
    expect(month.funds.map((fund) => fund.closing)).toEqual([924.99, 725]);
    expect(month.closing).toBe(1649.99);
  });

  it("keeps a paid payment in its month and moves an overdue unpaid one to the current month", () => {
    const months = buildCashflow({
      funds: [beto],
      entries: [contribution("beto", "2026-10-01", 1000)],
      payments: [payment("beto", "2026-10-20", 100, true), payment("beto", "2026-11-20", 250)],
      transfers: [],
      currentMonth: "2026-12",
      untilMonth: "2027-01",
    });

    expect(months.map((month) => month.outflows)).toEqual([100, 0, 250, 0]);
    expect(months.map((month) => month.closing)).toEqual([900, 900, 650, 650]);
    expect(paymentMonth(payment("beto", "2026-11-20", 250), "2026-12")).toBe("2026-12");
    expect(paymentMonth(payment("beto", "2026-11-20", 250, true), "2026-12")).toBe("2026-11");
    expect(paymentMonth(payment("beto", "2027-03-05", 250), "2026-12")).toBe("2027-03");
  });

  it("splits a payment only between the funds chosen for it", () => {
    const checking = { id: "conta-ana", monthlyRate: 0 };
    const funds = [ana, beto, checking];
    const [month] = buildCashflow({
      funds,
      entries: [],
      payments: [
        { ...payment("", "2027-01-10", 100.01), fundIds: ["conta-ana", "beto"] },
        { ...payment("ana", "2027-01-12", 40), fundIds: ["conta-ana"] },
        { ...payment("ana", "2027-01-15", 9), fundIds: ["caixinha-apagada"] },
      ],
      transfers: [],
      currentMonth: "2027-01",
      untilMonth: "2027-01",
    });

    expect(month.funds.map((fund) => fund.outflows)).toEqual([9, 50.01, 90]);
    expect(month.outflows).toBe(149.01);
  });

  it("names the paying funds in the funds' order, falling back to the old single choice and then to all", () => {
    const all = ["ana", "beto", "conta-ana"];

    expect(payingFunds({ fundId: "", fundIds: ["conta-ana", "ana"] }, all)).toEqual(["ana", "conta-ana"]);
    expect(payingFunds({ fundId: "beto", fundIds: [] }, all)).toEqual(["beto"]);
    expect(payingFunds({ fundId: "", fundIds: [] }, all)).toEqual(all);
    expect(payingFunds({ fundId: "caixinha-apagada", fundIds: ["outra-apagada"] }, all)).toEqual(all);
  });

  it("keeps a contribution that was made in its month and moves an overdue planned one to the current month", () => {
    const months = buildCashflow({
      funds: [beto],
      entries: [
        contribution("beto", "2026-11-05", 1000),
        contribution("beto", "2026-11-20", 300, false),
        contribution("beto", "2027-02-05", 500, false),
      ],
      payments: [],
      transfers: [],
      currentMonth: "2027-01",
      untilMonth: "2027-02",
    });

    expect(months.map((month) => month.contributions)).toEqual([1000, 0, 300, 500]);
    expect(months.map((month) => month.plannedContributions)).toEqual([0, 0, 300, 500]);
    expect(months.at(-1)?.closing).toBe(1800);
  });

  it("places an entry in its own month unless it is a planned contribution that is overdue", () => {
    expect(entryMonth(contribution("beto", "2026-11-20", 300, false), "2027-01")).toBe("2027-01");
    expect(entryMonth(contribution("beto", "2026-11-20", 300), "2027-01")).toBe("2026-11");
    expect(entryMonth(contribution("beto", "2027-03-01", 300, false), "2027-01")).toBe("2027-03");
    expect(entryMonth({ ...interest("beto", "2026-11-30", 5), done: false }, "2027-01")).toBe("2026-11");
  });

  it("reads records without the mark as made when they were recorded for a day that had come", () => {
    const createdAt = "2026-12-25T18:00:00.000Z";

    expect(recordDone({ done: null, date: "2026-12-05", createdAt })).toBe(true);
    expect(recordDone({ done: null, date: "2026-12-25", createdAt })).toBe(true);
    expect(recordDone({ done: null, date: "2027-01-05", createdAt })).toBe(false);
    expect(recordDone({ done: false, date: "2026-12-05", createdAt })).toBe(false);
    expect(recordDone({ done: true, date: "2027-01-05", createdAt })).toBe(true);
  });

  it("moves a transfer between funds without changing the total", () => {
    const months = buildCashflow({
      funds: [ana, beto],
      entries: [contribution("ana", "2026-12-01", 1000)],
      payments: [],
      transfers: [transfer("ana", "beto", "2027-01-10", 400.5), transfer("beto", "caixinha-apagada", "2027-02-01", 50)],
      currentMonth: "2027-01",
      untilMonth: "2027-02",
    });
    const [, january, february] = months;

    expect(january.funds.map((fund) => fund.transfers)).toEqual([-400.5, 400.5]);
    expect(january.transfers).toBe(0);
    expect(january.funds.map((fund) => fund.closing)).toEqual([609.5, 400.5]);
    expect(january.closing).toBe(1010);
    expect(february.funds[0].projectedInterest).toBe(6.1);
    expect(february.funds[1]).toMatchObject({ transfers: -50, closing: 350.5 });
  });

  it("keeps a planned transfer in the projection and moves an overdue one to the current month", () => {
    const months = buildCashflow({
      funds: [ana, beto],
      entries: [contribution("ana", "2026-11-01", 1000)],
      payments: [],
      transfers: [transfer("ana", "beto", "2026-11-20", 300, false), transfer("ana", "beto", "2027-02-10", 100, false)],
      currentMonth: "2027-01",
      untilMonth: "2027-02",
    });

    expect(months.map((month) => month.funds[1].transfers)).toEqual([0, 0, 300, 100]);
    expect(months.map((month) => month.funds[1].plannedTransfers)).toEqual([0, 0, 300, 100]);
    expect(months.map((month) => month.funds[0].plannedTransfers)).toEqual([0, 0, -300, -100]);
    expect(months.at(-1)?.funds[1].closing).toBe(400);
    expect(transferMonth(transfer("ana", "beto", "2026-11-20", 300), "2027-01")).toBe("2026-11");
  });

  it("ignores entries of a fund that no longer exists", () => {
    const [month] = buildCashflow({
      funds: [beto],
      entries: [contribution("caixinha-apagada", "2027-01-05", 999)],
      payments: [],
      transfers: [],
      currentMonth: "2027-01",
      untilMonth: "2027-01",
    });

    expect(month.contributions).toBe(0);
  });
});

describe("balancesOn", () => {
  const ledger = {
    funds: [ana, beto],
    entries: [
      contribution("ana", "2026-12-01", 1000),
      interest("ana", "2026-12-20", 10),
      contribution("ana", "2027-01-05", 400),
      contribution("beto", "2026-12-10", 600),
      contribution("beto", "2026-12-12", 250, false),
    ],
    payments: [
      payment("", "2026-12-15", 300, true),
      payment("ana", "2026-12-18", 700),
      payment("beto", "2027-02-01", 5000, true),
    ],
    transfers: [
      transfer("ana", "beto", "2026-12-22", 100),
      transfer("beto", "ana", "2027-01-03", 50),
      transfer("beto", "ana", "2026-12-23", 70, false),
    ],
  };

  it("counts what is dated up to the day: contributions and transfers made, interest and paid payments", () => {
    const balances = balancesOn(ledger, "2026-12-25");

    expect(balances.get("ana")).toEqual({
      contributions: 1000,
      interest: 10,
      transfers: -100,
      outflows: 150,
      balance: 760,
    });
    expect(balances.get("beto")).toEqual({
      contributions: 600,
      interest: 0,
      transfers: 100,
      outflows: 150,
      balance: 550,
    });
  });

  it("includes the day itself", () => {
    expect(balancesOn(ledger, "2027-01-05").get("ana")?.balance).toBe(1210);
  });
});
