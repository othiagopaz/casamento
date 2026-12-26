import { describe, expect, it } from "vitest";

import { END_OF_TIME, asIfAllDone } from "./cashflow";
import { buildSettlement } from "./settlement";

const funds = [
  { id: "reserva-ana", owner: "Ana" },
  { id: "conta-ana", owner: "Ana" },
  { id: "conta-beto", owner: "Beto" },
  { id: "conjunta", owner: "Os dois" },
];

const payment = (fundIds: string[], dueDate: string, amount: number, paid = true) => ({
  fundId: "",
  fundIds,
  dueDate,
  amount,
  paid,
});
const transfer = (fromFundId: string, toFundId: string, date: string, amount: number, done = true) => ({
  fromFundId,
  toFundId,
  date,
  amount,
  done,
});

const contribution = (fundId: string, date: string, amount: number, done = true) =>
  ({ fundId, kind: "contribution", date, amount, done }) as const;

const settle = (
  payments: ReturnType<typeof payment>[],
  transfers: ReturnType<typeof transfer>[] = [],
  entries: ReturnType<typeof contribution>[] = [],
) => buildSettlement({ funds, entries, payments, transfers, date: "2026-12-25", sharedOwner: "Os dois" });

describe("buildSettlement", () => {
  it("asks the one who paid less for half the difference", () => {
    const result = settle([payment(["conta-ana"], "2026-12-10", 4800)]);

    expect(result?.people.map((person) => [person.owner, person.total])).toEqual([
      ["Ana", 4800],
      ["Beto", 0],
    ]);
    expect(result?.owes).toEqual({ from: "Beto", to: "Ana", amount: 2400, planned: 0 });
  });

  it("counts only what is paid and dated up to the day, by the share that left each owner's funds", () => {
    const result = settle([
      payment(["conta-ana", "conta-beto"], "2026-12-01", 1000),
      payment(["conta-beto"], "2026-12-05", 300),
      payment(["conta-ana"], "2026-12-20", 9000, false),
      payment(["conta-ana"], "2027-01-05", 700),
      payment(["conjunta"], "2026-12-06", 400),
    ]);

    expect(result?.people.map((person) => person.paid)).toEqual([500, 800]);
    expect(result?.owes).toMatchObject({ from: "Ana", to: "Beto", amount: 150 });
  });

  it("settles with a transfer between the two and ignores one between funds of the same owner", () => {
    const result = settle(
      [payment(["conta-ana"], "2026-12-10", 4800)],
      [transfer("conta-beto", "conta-ana", "2026-12-20", 2400), transfer("reserva-ana", "conta-ana", "2026-12-21", 900)],
    );

    expect(result?.people).toEqual([
      { owner: "Ana", paid: 4800, sent: 0, received: 2400, total: 2400, contributed: 0 },
      { owner: "Beto", paid: 0, sent: 2400, received: 0, total: 2400, contributed: 0 },
    ]);
    expect(result?.owes).toBeNull();
  });

  it("reports a transfer that is still to come as planned, without settling yet", () => {
    const result = settle(
      [payment(["conta-ana"], "2026-12-10", 4800)],
      [transfer("conta-beto", "conta-ana", "2027-01-10", 2000)],
    );

    expect(result?.owes).toEqual({ from: "Beto", to: "Ana", amount: 2400, planned: 2000 });
  });

  it("keeps a transfer that was not made as planned, even after its day", () => {
    const result = settle(
      [payment(["conta-ana"], "2026-12-10", 4800)],
      [transfer("conta-beto", "conta-ana", "2026-12-20", 2400, false)],
    );

    expect(result?.people.map((person) => person.total)).toEqual([4800, 0]);
    expect(result?.owes).toEqual({ from: "Beto", to: "Ana", amount: 2400, planned: 2400 });
  });

  it("counts money moved into a shared fund as put in by whoever sent it", () => {
    const result = settle([], [transfer("conta-ana", "conjunta", "2026-12-10", 1000)]);

    expect(result?.owes).toMatchObject({ from: "Beto", to: "Ana", amount: 500 });
  });

  it("shows the contributions each has made up to the day, without changing who owes what", () => {
    const result = settle(
      [payment(["conta-ana"], "2026-12-10", 4800)],
      [],
      [
        contribution("conta-ana", "2026-12-05", 2400),
        contribution("reserva-ana", "2026-11-05", 100),
        contribution("conta-beto", "2026-12-05", 2400, false),
        contribution("conta-beto", "2027-01-05", 2400),
        contribution("conjunta", "2026-12-05", 900),
      ],
    );

    expect(result?.people.map((person) => person.contributed)).toEqual([2500, 0]);
    expect(result?.owes).toMatchObject({ from: "Beto", to: "Ana", amount: 2400 });
  });

  it("reads the plans as done when asked how it ends with everything carried out", () => {
    const plans = {
      entries: [contribution("conta-beto", "2027-01-05", 2400, false)],
      payments: [payment(["conta-ana"], "2026-12-10", 4800), payment(["conta-beto"], "2027-03-01", 1000, false)],
      transfers: [transfer("conta-beto", "conta-ana", "2027-01-10", 2400, false)],
    };
    const today = buildSettlement({ funds, ...plans, date: "2026-12-25", sharedOwner: "Os dois" });
    const inTheEnd = buildSettlement({ funds, ...asIfAllDone(plans), date: END_OF_TIME, sharedOwner: "Os dois" });

    expect(today?.owes).toEqual({ from: "Beto", to: "Ana", amount: 2400, planned: 2400 });
    expect(inTheEnd?.people).toEqual([
      { owner: "Ana", paid: 4800, sent: 0, received: 2400, total: 2400, contributed: 0 },
      { owner: "Beto", paid: 1000, sent: 2400, received: 0, total: 3400, contributed: 2400 },
    ]);
    expect(inTheEnd?.owes).toEqual({ from: "Ana", to: "Beto", amount: 500, planned: 0 });
  });

  it("needs exactly two owners", () => {
    const one = buildSettlement({
      funds: funds.filter((fund) => fund.owner !== "Beto"),
      entries: [],
      payments: [],
      transfers: [],
      date: "2026-12-25",
      sharedOwner: "Os dois",
    });

    expect(one).toBeNull();
  });
});
