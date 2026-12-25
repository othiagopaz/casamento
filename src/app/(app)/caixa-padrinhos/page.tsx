import type { Metadata } from "next";

import { listDocs } from "@/lib/data";
import { GiftBoxView } from "@/modules/caixa-padrinhos/gift-box-view";

export const metadata: Metadata = { title: "Caixa dos padrinhos" };

export default async function GiftBoxPage() {
  const [items, groups] = await Promise.all([listDocs("giftBoxItems"), listDocs("giftBoxGroups")]);
  return <GiftBoxView items={items} groups={groups} />;
}
