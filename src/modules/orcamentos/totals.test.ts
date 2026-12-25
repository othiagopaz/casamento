import { describe, expect, it } from "vitest";

import { type QuoteItem, quoteItemSchema } from "./schema";
import { hasPricedItems, itemTotal, quoteTotal } from "./totals";

const item = (overrides: Partial<QuoteItem>): QuoteItem =>
  quoteItemSchema.parse({ id: "x", label: "Item", ...overrides });

describe("quote totals", () => {
  it("adds fixed, per-guest and per-unit items", () => {
    const quote = {
      items: [
        item({ kind: "fixed", amount: 10_000 }),
        item({ kind: "perGuest", amount: 150 }),
        item({ kind: "perUnit", amount: 5.2, quantity: 300 }),
        item({ kind: "info", note: "Cortesia" }),
      ],
    };
    expect(quoteTotal(quote, 100)).toBe(10_000 + 15_000 + 1_560);
  });

  it("scales only the per-guest items with the guest count", () => {
    const quote = { items: [item({ kind: "fixed", amount: 1_000 }), item({ kind: "perGuest", amount: 10 })] };
    expect(quoteTotal(quote, 50)).toBe(1_500);
    expect(quoteTotal(quote, 200)).toBe(3_000);
  });

  it("ignores items that still have no price or no quantity", () => {
    expect(itemTotal(item({ kind: "fixed" }), 100)).toBeNull();
    expect(itemTotal(item({ kind: "perUnit", amount: 7 }), 100)).toBeNull();
    expect(quoteTotal({ items: [item({ kind: "perUnit", amount: 7 })] }, 100)).toBe(0);
  });

  it("knows when a quote has nothing priced yet", () => {
    expect(hasPricedItems({ items: [item({ kind: "info", note: "Sim" }), item({ kind: "fixed" })] })).toBe(false);
    expect(hasPricedItems({ items: [item({ kind: "fixed", amount: 0 })] })).toBe(true);
  });
});
