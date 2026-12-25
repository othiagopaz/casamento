import type { Metadata } from "next";

import { listDocs } from "@/lib/data";
import { getSettings, sideOptions } from "@/modules/ajustes/settings";
import { GuestsView } from "@/modules/convidados/guests-view";

export const metadata: Metadata = { title: "Convidados" };

export default async function GuestsPage() {
  const [guests, settings] = await Promise.all([listDocs("guests"), getSettings()]);
  const sides = sideOptions(
    settings,
    guests.map((guest) => guest.side),
  );
  return <GuestsView guests={guests} sides={sides} />;
}
