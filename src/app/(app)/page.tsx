import { ArrowRight, CircleAlert } from "lucide-react";
import Link from "next/link";

import { Card, Stat } from "@/components/ui";
import { byOrder, listDocs } from "@/lib/data";
import { daysBetween, formatDate, plural, todayISO } from "@/lib/format";
import { navItems } from "@/lib/nav";
import { coupleName, getSettings } from "@/modules/ajustes/settings";
import { mainList } from "@/modules/convidados/lists";

function countdownText(weddingDate: string): string {
  const days = daysBetween(todayISO(), weddingDate);
  if (days > 1) return `Faltam ${days} dias`;
  if (days === 1) return "É amanhã!";
  if (days === 0) return "É hoje!";
  return "Já casados!";
}

export default async function HomePage() {
  const [settings, everyGuest, categories, quotes, moments] = await Promise.all([
    getSettings(),
    listDocs("guests"),
    listDocs("quoteCategories"),
    listDocs("quotes"),
    listDocs("songMoments"),
  ]);

  const guests = mainList(everyGuest);
  const attendants = guests.filter((guest) => guest.isAttendant).length;
  const sides = [settings.partner1, settings.partner2].filter(Boolean);
  const sideDetail = sides
    .map((side) => `${guests.filter((guest) => guest.side === side).length} de ${side}`)
    .join(" · ");

  const closedCategoryIds = new Set(
    quotes.filter((quote) => quote.status === "fechado").map((quote) => quote.categoryId),
  );
  const openCategories = byOrder(categories).filter((category) => !closedCategoryIds.has(category.id));
  const openMoments = byOrder(moments).filter(
    (moment) => !moment.songs.some((song) => song.id === moment.chosenSongId),
  );

  return (
    <>
      <header className="mb-8">
        <h1 className="font-display text-4xl font-medium tracking-tight sm:text-5xl">
          {coupleName(settings)}
        </h1>
        {settings.weddingDate ? (
          <p className="mt-2 text-[15px] text-muted">
            <span className="font-medium text-accent-strong">{countdownText(settings.weddingDate)}</span>
            {" · "}
            {formatDate(settings.weddingDate)}
          </p>
        ) : (
          <p className="mt-2 text-[15px] text-muted">
            <Link href="/ajustes" className="underline underline-offset-4">
              Defina a data do casamento
            </Link>{" "}
            para ver a contagem regressiva.
          </p>
        )}
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Convidados" value={guests.length} detail={sideDetail || undefined} />
        <Stat label="Padrinhos" value={attendants} />
        <Stat
          label="Fornecedores fechados"
          value={`${categories.length - openCategories.length}/${categories.length}`}
        />
        <Stat
          label="Músicas definidas"
          value={`${moments.length - openMoments.length}/${moments.length}`}
        />
      </section>

      {openCategories.length + openMoments.length > 0 ? (
        <Card className="mt-6 p-5">
          <h2 className="flex items-center gap-2 font-display text-xl">
            <CircleAlert className="size-5 text-gold" />
            Ainda falta decidir
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2">
            {openCategories.length > 0 ? (
              <div>
                <p className="text-xs font-medium tracking-wide text-muted uppercase">Fornecedores</p>
                <ul className="mt-2 flex flex-col gap-1">
                  {openCategories.map((category) => (
                    <li key={category.id}>
                      <Link
                        href={`/orcamentos?c=${category.id}`}
                        className="flex items-center justify-between rounded-lg px-2 py-1.5 text-[15px] hover:bg-paper"
                      >
                        {category.name}
                        <span className="text-xs text-muted">
                          {plural(
                            quotes.filter((quote) => quote.categoryId === category.id).length,
                            "orçamento",
                            "orçamentos",
                          )}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {openMoments.length > 0 ? (
              <div>
                <p className="text-xs font-medium tracking-wide text-muted uppercase">Músicas</p>
                <ul className="mt-2 flex flex-col gap-1">
                  {openMoments.map((moment) => (
                    <li key={moment.id}>
                      <Link
                        href="/musicas"
                        className="flex items-center justify-between rounded-lg px-2 py-1.5 text-[15px] hover:bg-paper"
                      >
                        {moment.name}
                        <span className="text-xs text-muted">{plural(moment.songs.length, "opção", "opções")}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </Card>
      ) : null}

      <section className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {navItems
          .filter((item) => item.href !== "/")
          .map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group flex items-start gap-3 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-accent/50"
            >
              <span className="rounded-xl bg-accent-soft p-2.5 text-accent-strong">
                <item.icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{item.label}</span>
                <span className="block text-sm text-muted">{item.description}</span>
              </span>
              <ArrowRight className="mt-1 size-4 text-muted opacity-0 transition-opacity group-hover:opacity-100" />
            </Link>
          ))}
      </section>
    </>
  );
}
