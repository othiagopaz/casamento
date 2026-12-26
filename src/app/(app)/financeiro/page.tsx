import type { Metadata } from "next";

import { byOrder, listDocs } from "@/lib/data";
import { todayISO } from "@/lib/format";
import { getSettings } from "@/modules/ajustes/settings";
import { addMonths, monthOf } from "@/modules/financeiro/cashflow";
import { FinanceView } from "@/modules/financeiro/finance-view";

export const metadata: Metadata = { title: "Financeiro" };

export default async function FinancePage() {
  const [settings, funds, entries, payments] = await Promise.all([
    getSettings(),
    listDocs("funds"),
    listDocs("fundEntries"),
    listDocs("payments"),
  ]);
  const today = todayISO();
  const currentMonth = monthOf(today);
  const weddingMonth = settings.weddingDate ? monthOf(settings.weddingDate) : "";

  return (
    <FinanceView
      funds={byOrder(funds)}
      entries={entries}
      payments={payments}
      today={today}
      untilMonth={weddingMonth > currentMonth ? weddingMonth : addMonths(currentMonth, 11)}
      partners={[settings.partner1 || "Noiva", settings.partner2 || "Noivo"]}
    />
  );
}
