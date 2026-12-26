import { describe, expect, it } from "vitest";

import { daysBetween, formatDecimalInput, formatMonth, parseDecimal, plural } from "./format";

describe("parseDecimal", () => {
  it.each([
    ["1.234,56", 1234.56],
    ["R$ 2.497,00", 2497],
    ["5,2", 5.2],
    ["5.2", 5.2],
    ["1.500", 1500],
    ["10.285", 10285],
    ["176", 176],
  ])("reads %s as %d", (input, expected) => {
    expect(parseDecimal(input)).toBe(expected);
  });

  it("returns null for text without digits", () => {
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal("cortesia")).toBeNull();
  });

  it("round-trips through the input formatter", () => {
    expect(parseDecimal(formatDecimalInput(1234.5))).toBe(1234.5);
    expect(formatDecimalInput(null)).toBe("");
  });
});

describe("dates and plurals", () => {
  it("counts days between two dates", () => {
    expect(daysBetween("2026-12-25", "2027-01-01")).toBe(7);
    expect(daysBetween("2027-01-01", "2026-12-25")).toBe(-7);
  });

  it("picks the singular only for one", () => {
    expect(plural(1, "opção", "opções")).toBe("1 opção");
    expect(plural(0, "opção", "opções")).toBe("0 opções");
  });
});

describe("formatMonth", () => {
  it("writes the month in full with the year", () => {
    expect(formatMonth("2027-03")).toBe("Março de 2027");
    expect(formatMonth("2026-12")).toBe("Dezembro de 2026");
  });

  it("returns the input when it is not a month", () => {
    expect(formatMonth("sem data")).toBe("sem data");
  });
});
