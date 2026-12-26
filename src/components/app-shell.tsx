"use client";

import { LogOut, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { logout } from "@/app/login/actions";
import { cn } from "@/lib/format";
import { navItems } from "@/lib/nav";

// The phone's bottom bar has room for six tabs; the couple's name in the top bar already leads home.
const mobileNavItems = navItems.filter((item) => item.href !== "/");

const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

export function AppShell({ coupleName, children }: { coupleName: string; children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface/60 px-3 py-6 md:flex">
        <Link href="/" className="px-3 font-display text-2xl leading-tight">
          {coupleName}
        </Link>
        <nav className="mt-8 flex flex-1 flex-col gap-0.5">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(pathname, item.href) ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] transition-colors",
                isActive(pathname, item.href)
                  ? "bg-accent-soft font-medium text-accent-strong"
                  : "text-muted hover:bg-ink/5 hover:text-ink",
              )}
            >
              <item.icon className="size-[18px]" />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex flex-col gap-0.5 border-t border-line pt-3">
          <Link
            href="/ajustes"
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-[15px]",
              isActive(pathname, "/ajustes")
                ? "bg-accent-soft font-medium text-accent-strong"
                : "text-muted hover:bg-ink/5 hover:text-ink",
            )}
          >
            <Settings className="size-[18px]" />
            Ajustes
          </Link>
          <form action={logout}>
            <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[15px] text-muted hover:bg-ink/5 hover:text-ink">
              <LogOut className="size-[18px]" />
              Sair
            </button>
          </form>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-paper/90 px-4 py-3 backdrop-blur md:hidden">
        <Link href="/" className="font-display text-xl">
          {coupleName}
        </Link>
        <Link href="/ajustes" aria-label="Ajustes" className="rounded-lg p-2 text-muted">
          <Settings className="size-5" />
        </Link>
      </header>

      <main className="min-w-0 px-4 pt-6 pb-28 sm:px-8 md:py-10">
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 flex overflow-x-auto border-t border-line bg-surface/95 px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
        {mobileNavItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive(pathname, item.href) ? "page" : undefined}
            className={cn(
              "flex min-w-[3.75rem] flex-1 flex-col items-center gap-0.5 rounded-lg px-0.5 py-1.5 text-[10.5px] tracking-tight",
              isActive(pathname, item.href) ? "font-medium text-accent-strong" : "text-muted",
            )}
          >
            <item.icon className="size-5" />
            <span className="whitespace-nowrap">{item.shortLabel ?? item.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
