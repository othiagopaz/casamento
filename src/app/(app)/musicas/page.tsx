import type { Metadata } from "next";

import { byOrder, listDocs } from "@/lib/data";
import { SongsView } from "@/modules/musicas/songs-view";

export const metadata: Metadata = { title: "Músicas" };

export default async function SongsPage() {
  return <SongsView moments={byOrder(await listDocs("songMoments"))} />;
}
