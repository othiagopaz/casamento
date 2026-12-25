import { AppShell } from "@/components/app-shell";
import { requireSession } from "@/lib/auth";
import { coupleName, getSettings } from "@/modules/ajustes/settings";

// Every page here shows private data read at request time, so nothing may be prerendered.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  await requireSession();
  const settings = await getSettings();
  return <AppShell coupleName={coupleName(settings)}>{children}</AppShell>;
}
