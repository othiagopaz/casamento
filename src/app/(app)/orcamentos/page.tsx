import type { Metadata } from "next";

import { byOrder, listDocs } from "@/lib/data";
import { getSettings } from "@/modules/ajustes/settings";
import { QuotesView } from "@/modules/orcamentos/quotes-view";

export const metadata: Metadata = { title: "Orçamentos" };

export default async function QuotesPage({ searchParams }: PageProps<"/orcamentos">) {
  const [{ c }, categories, quotes, guests, settings] = await Promise.all([
    searchParams,
    listDocs("quoteCategories"),
    listDocs("quotes"),
    listDocs("guests"),
    getSettings(),
  ]);
  const ordered = byOrder(categories);
  const selected = ordered.find((category) => category.id === c) ?? ordered[0] ?? null;

  return (
    <QuotesView
      key={selected?.id ?? "none"}
      categories={ordered}
      selected={selected}
      quotes={quotes}
      guestListSize={guests.length}
      guestEstimate={settings.guestEstimate}
    />
  );
}
