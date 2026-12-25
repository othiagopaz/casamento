import type { Quote, QuoteItem } from "./schema";

export function itemTotal(item: QuoteItem, guestCount: number): number | null {
  if (item.amount === null) return null;
  if (item.kind === "fixed") return item.amount;
  if (item.kind === "perGuest") return item.amount * guestCount;
  if (item.kind === "perUnit") return item.quantity === null ? null : item.amount * item.quantity;
  return null;
}

export function quoteTotal(quote: Pick<Quote, "items">, guestCount: number): number {
  return quote.items.reduce((sum, item) => sum + (itemTotal(item, guestCount) ?? 0), 0);
}

export function hasPricedItems(quote: Pick<Quote, "items">): boolean {
  return quote.items.some((item) => item.kind !== "info" && item.amount !== null);
}
