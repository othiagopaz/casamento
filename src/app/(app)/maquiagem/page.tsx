import type { Metadata } from "next";

import { byOrder, listDocs } from "@/lib/data";
import { todayISO } from "@/lib/format";
import { MakeupView } from "@/modules/maquiagem/makeup-view";

export const metadata: Metadata = { title: "Maquiagem" };

export default async function MakeupPage() {
  const [steps, looks] = await Promise.all([listDocs("makeupSteps"), listDocs("makeupLooks")]);
  const newestFirst = [...looks].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
  );
  return <MakeupView steps={byOrder(steps)} looks={newestFirst} today={todayISO()} />;
}
