import { isAuthenticated } from "@/lib/auth";
import { collections } from "@/lib/collections";
import { todayISO } from "@/lib/format";
import { getStore } from "@/lib/store";

export async function GET() {
  if (!(await isAuthenticated())) return new Response("Não autorizado", { status: 401 });

  const store = getStore();
  const entries = await Promise.all(
    Object.keys(collections).map(async (name) => [name, await store.list(name)] as const),
  );

  return new Response(JSON.stringify(Object.fromEntries(entries), null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="casamento-backup-${todayISO()}.json"`,
      "cache-control": "no-store",
    },
  });
}
