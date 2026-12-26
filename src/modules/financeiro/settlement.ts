import { type PaymentRef, type TransferRef, fromCents, paymentShares, toCents } from "./cashflow";

/** `total` is what the person has put in so far: paid + sent to the other side - received from it. */
export type PersonShare = { owner: string; paid: number; sent: number; received: number; total: number };

export type Settlement = {
  people: [PersonShare, PersonShare];
  /** Who passes how much to whom so both have put in the same; `planned` of it is already in future transfers. */
  owes: { from: string; to: string; amount: number; planned: number } | null;
};

/**
 * What each of the two owners has paid up to `date`, and what one has to pass to the other for both
 * to have paid half. A fund without an owner, or owned by `sharedOwner`, belongs to no one: what is
 * paid from it counts for neither, and money moved into it counts as put in by whoever sent it.
 * Returns `null` unless the funds have exactly two owners.
 */
export function buildSettlement({
  funds,
  payments,
  transfers,
  date,
  sharedOwner,
}: {
  funds: { id: string; owner: string }[];
  payments: PaymentRef[];
  transfers: TransferRef[];
  date: string;
  sharedOwner: string;
}): Settlement | null {
  const ownerOf = new Map<string, string>();
  for (const fund of funds) {
    const owner = fund.owner.trim();
    if (owner && owner !== sharedOwner) ownerOf.set(fund.id, owner);
  }
  const owners = [...new Set(ownerOf.values())];
  if (owners.length !== 2) return null;

  const fundIds = funds.map((fund) => fund.id);
  const zero = () => ({ paid: 0, sent: 0, received: 0, planned: 0 });
  const [first, second] = [zero(), zero()];
  const of = (owner: string | undefined) => (owner === owners[0] ? first : owner === owners[1] ? second : null);

  for (const payment of payments) {
    if (!payment.paid || payment.dueDate > date) continue;
    for (const [fundId, share] of paymentShares(payment, fundIds)) {
      const person = of(ownerOf.get(fundId));
      if (person) person.paid += share;
    }
  }
  for (const transfer of transfers) {
    const from = of(ownerOf.get(transfer.fromFundId));
    const to = of(ownerOf.get(transfer.toFundId));
    if (from === to) continue;
    const cents = toCents(transfer.amount);
    if (transfer.date > date) {
      if (from && to) {
        from.planned += cents;
        to.planned -= cents;
      }
      continue;
    }
    if (from) from.sent += cents;
    if (to) to.received += cents;
  }

  const totals = [first, second].map((person) => person.paid + person.sent - person.received);
  const gap = totals[0] - totals[1];
  const debtor = gap > 0 ? 1 : 0;
  const share = (index: number): PersonShare => {
    const person = index === 0 ? first : second;
    return {
      owner: owners[index],
      paid: fromCents(person.paid),
      sent: fromCents(person.sent),
      received: fromCents(person.received),
      total: fromCents(totals[index]),
    };
  };

  return {
    people: [share(0), share(1)],
    owes:
      gap === 0
        ? null
        : {
            from: owners[debtor],
            to: owners[1 - debtor],
            amount: fromCents(Math.round(Math.abs(gap) / 2)),
            planned: fromCents(Math.max(0, (debtor === 0 ? first : second).planned)),
          },
  };
}
