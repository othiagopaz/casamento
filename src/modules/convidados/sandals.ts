type Wearer = { sex: string; sandalSize: string };

/** Sandals are a gift for the women only: no one else is counted, whatever size was written down. */
export const getsSandals = (guest: Wearer): boolean => guest.sex === "M";

export type SandalSummary = {
  /** How many women there are, which is how many pairs are needed. */
  needed: number;
  /** How many of them already have a size written down. */
  sized: number;
  /** Pairs per size, smallest first. */
  sizes: [size: string, count: number][];
};

export function sandalSummary(guests: Wearer[]): SandalSummary {
  const women = guests.filter(getsSandals);
  const tally = new Map<string, number>();
  for (const guest of women) {
    if (guest.sandalSize) tally.set(guest.sandalSize, (tally.get(guest.sandalSize) ?? 0) + 1);
  }
  return {
    needed: women.length,
    sized: women.filter((guest) => guest.sandalSize).length,
    sizes: [...tally.entries()].sort(([a], [b]) => a.localeCompare(b, "pt-BR", { numeric: true })),
  };
}
