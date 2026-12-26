"use client";

import { ArrowUp, Crown, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { Dialog, DialogActions } from "@/components/dialog";
import { Segmented } from "@/components/segmented";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorNote,
  Field,
  Input,
  PageHeader,
  Select,
  Stat,
  Textarea,
} from "@/components/ui";
import type { Doc } from "@/lib/collections";
import { cn } from "@/lib/format";
import { useDocActions } from "@/lib/use-doc-actions";

import { mainList, reserveList } from "./lists";
import { type Guest, guestSexOptions } from "./schema";

type GuestDoc = Doc<"guests">;

/** Which of the two lists is on screen. */
type List = "main" | "reserve";

const ALL = "";

const emptyGuest = (side: string, reserve: boolean): Guest => ({
  name: "",
  category: "",
  side,
  isAttendant: false,
  sex: "",
  sandalSize: "",
  notes: "",
  reserve,
});

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

export function GuestsView({ guests: everyone, sides }: { guests: GuestDoc[]; sides: string[] }) {
  const actions = useDocActions();
  const [list, setList] = useState<List>("main");
  const [search, setSearch] = useState("");
  const [side, setSide] = useState(ALL);
  const [category, setCategory] = useState(ALL);
  const [onlyAttendants, setOnlyAttendants] = useState(false);
  const [editing, setEditing] = useState<GuestDoc | "new" | null>(null);

  /** The main list: every total on this page counts only these. */
  const guests = useMemo(() => mainList(everyone), [everyone]);
  const reserve = useMemo(() => reserveList(everyone), [everyone]);
  const onReserve = list === "reserve";
  const listed = onReserve ? reserve : guests;

  const categories = useMemo(
    () => [...new Set(everyone.map((guest) => guest.category).filter(Boolean))].sort(),
    [everyone],
  );

  const visible = useMemo(() => {
    const query = normalize(search.trim());
    return listed.filter(
      (guest) =>
        (!query || normalize(guest.name).includes(query)) &&
        (side === ALL || guest.side === side) &&
        (category === ALL || guest.category === category) &&
        (!onlyAttendants || guest.isAttendant),
    );
  }, [listed, search, side, category, onlyAttendants]);

  const sandalTally = useMemo(() => {
    const tally = new Map<string, number>();
    for (const guest of guests) {
      if (guest.sandalSize) tally.set(guest.sandalSize, (tally.get(guest.sandalSize) ?? 0) + 1);
    }
    return [...tally.entries()].sort(([a], [b]) => a.localeCompare(b, "pt-BR", { numeric: true }));
  }, [guests]);
  const withoutSandalSize = guests.filter((guest) => !guest.sandalSize).length;

  return (
    <>
      <PageHeader title="Convidados" description="Toque em um nome para editar.">
        <Button variant="primary" onClick={() => setEditing("new")}>
          <Plus className="size-4" />
          Novo convidado
        </Button>
      </PageHeader>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Total"
          value={guests.length}
          detail={sides.map((name) => `${guests.filter((guest) => guest.side === name).length} de ${name}`).join(" · ")}
        />
        <Stat label="Padrinhos" value={guests.filter((guest) => guest.isAttendant).length} />
        <Stat
          label="Mulheres / Homens"
          value={`${guests.filter((guest) => guest.sex === "M").length} / ${guests.filter((guest) => guest.sex === "H").length}`}
        />
        <Stat
          label="Chinelos"
          value={`${guests.length - withoutSandalSize}/${guests.length}`}
          detail={
            sandalTally.length > 0
              ? sandalTally.map(([size, count]) => `${size} ×${count}`).join(" · ")
              : "Nenhum tamanho anotado ainda"
          }
        />
      </section>

      <Segmented
        label="Lista"
        value={list}
        onChange={setList}
        options={[
          ["main", `Lista principal (${guests.length})`],
          ["reserve", `Reserva (${reserve.length})`],
        ]}
        className="mt-6"
      />
      {onReserve ? (
        <p className="mt-2 text-sm text-muted">
          Quem está na reserva não conta no total, nos chinelos nem nos orçamentos. Toque em “Mover” quando abrir
          uma vaga.
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por nome"
            aria-label="Buscar por nome"
            className="pl-9"
          />
        </div>
        <Select value={side} onChange={(event) => setSide(event.target.value)} aria-label="Lado" className="w-auto">
          <option value={ALL}>Todos os lados</option>
          {sides.map((name) => (
            <option key={name} value={name}>
              Lado {name}
            </option>
          ))}
        </Select>
        <Select
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          aria-label="Categoria"
          className="w-auto"
        >
          <option value={ALL}>Todas as categorias</option>
          {categories.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </Select>
        <Button
          aria-pressed={onlyAttendants}
          onClick={() => setOnlyAttendants((value) => !value)}
          className={cn(onlyAttendants && "border-gold bg-gold-soft text-gold hover:bg-gold-soft")}
        >
          <Crown className="size-4" />
          Só padrinhos
        </Button>
      </div>

      <p className="mt-4 mb-2 text-sm text-muted">
        {visible.length === listed.length
          ? `${listed.length} ${onReserve ? "na reserva" : "convidados"}`
          : `${visible.length} de ${listed.length} ${onReserve ? "na reserva" : "convidados"}`}
      </p>
      <ErrorNote error={actions.error} />

      {visible.length === 0 ? (
        <EmptyState title={onReserve && listed.length === 0 ? "Reserva vazia" : "Ninguém por aqui"}>
          {listed.length > 0
            ? "Nenhum convidado bate com esses filtros."
            : onReserve
              ? "Anote aqui quem entra na lista principal se abrir uma vaga."
              : "Adicione o primeiro convidado."}
        </EmptyState>
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {visible.map((guest) => (
            <div key={guest.id} className="flex items-center">
              <button
                type="button"
                onClick={() => setEditing(guest)}
                className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left hover:bg-paper"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 font-medium">
                    <span className="truncate">{guest.name}</span>
                    {guest.isAttendant ? (
                      <Crown aria-label="Padrinho" className="size-3.5 shrink-0 text-gold" />
                    ) : null}
                  </span>
                  {guest.notes ? <span className="block truncate text-sm text-muted">{guest.notes}</span> : null}
                </span>
                <span className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                  {guest.sandalSize ? <Badge>Chinelo {guest.sandalSize}</Badge> : null}
                  {guest.category ? <Badge>{guest.category}</Badge> : null}
                  {guest.side ? <Badge tone="accent">{guest.side}</Badge> : null}
                </span>
              </button>
              {guest.reserve ? (
                <button
                  type="button"
                  disabled={actions.pending}
                  onClick={() => actions.update("guests", guest.id, { reserve: false })}
                  aria-label={`Mover ${guest.name} para a lista principal`}
                  className="mr-3 flex h-9 shrink-0 items-center gap-1 rounded-lg border border-line px-2.5 text-xs font-medium text-accent-strong hover:bg-accent-soft disabled:opacity-50"
                >
                  <ArrowUp className="size-3.5" />
                  Mover
                </button>
              ) : null}
            </div>
          ))}
        </Card>
      )}

      <GuestDialog
        key={editing === null ? "closed" : editing === "new" ? "new" : editing.id}
        editing={editing}
        sides={sides}
        categories={categories}
        defaultSide={side}
        defaultReserve={onReserve}
        onClose={() => setEditing(null)}
      />
    </>
  );
}

function GuestDialog({
  editing,
  sides,
  categories,
  defaultSide,
  defaultReserve,
  onClose,
}: {
  editing: GuestDoc | "new" | null;
  sides: string[];
  categories: string[];
  defaultSide: string;
  defaultReserve: boolean;
  onClose: () => void;
}) {
  const existing = editing !== null && editing !== "new" ? editing : null;
  const [form, setForm] = useState<Guest>(existing ?? emptyGuest(defaultSide, defaultReserve));
  const actions = useDocActions();
  const set = <K extends keyof Guest>(key: K, value: Guest[K]) => setForm((current) => ({ ...current, [key]: value }));

  const save = (keepOpen: boolean) => {
    if (existing) {
      actions.update("guests", existing.id, form, onClose);
    } else {
      actions.create("guests", form, () => {
        if (keepOpen) setForm({ ...emptyGuest(form.side, form.reserve), category: form.category });
        else onClose();
      });
    }
  };

  return (
    <Dialog open={editing !== null} onClose={onClose} title={existing ? "Editar convidado" : "Novo convidado"}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          save(false);
        }}
      >
        <Field label="Nome">
          <Input value={form.name} onChange={(event) => set("name", event.target.value)} autoFocus required />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Lado">
            <Select value={form.side} onChange={(event) => set("side", event.target.value)}>
              <option value="">—</option>
              {sides.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Categoria">
            <Input
              value={form.category}
              onChange={(event) => set("category", event.target.value)}
              list="categorias-convidados"
              placeholder="Família, Amigo…"
            />
            <datalist id="categorias-convidados">
              {categories.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </Field>
          <Field label="Sexo">
            <Select value={form.sex} onChange={(event) => set("sex", event.target.value as Guest["sex"])}>
              <option value="">—</option>
              {guestSexOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Tamanho do chinelo">
            <Input
              value={form.sandalSize}
              onChange={(event) => set("sandalSize", event.target.value)}
              inputMode="numeric"
              placeholder="37/38"
            />
          </Field>
        </div>
        <label className="flex items-center gap-2.5 text-[15px]">
          <input
            type="checkbox"
            checked={form.isAttendant}
            onChange={(event) => set("isAttendant", event.target.checked)}
            className="size-4 accent-accent"
          />
          É padrinho ou madrinha
        </label>
        <label className="flex items-start gap-2.5 text-[15px]">
          <input
            type="checkbox"
            checked={form.reserve}
            onChange={(event) => set("reserve", event.target.checked)}
            className="mt-1 size-4 shrink-0 accent-accent"
          />
          <span>
            Está na lista reserva
            <span className="block text-xs text-muted">
              Fica guardado à parte e só conta como convidado depois de ir para a lista principal.
            </span>
          </span>
        </label>
        <Field label="Observações">
          <Textarea value={form.notes} onChange={(event) => set("notes", event.target.value)} rows={2} />
        </Field>
        <ErrorNote error={actions.error} />
        <DialogActions>
          {existing ? (
            <Button
              variant="danger"
              className="mr-auto"
              disabled={actions.pending}
              onClick={() => {
                if (window.confirm(`Remover ${existing.name} da lista?`)) actions.remove("guests", existing.id, onClose);
              }}
            >
              Remover
            </Button>
          ) : (
            <Button disabled={actions.pending} onClick={() => save(true)}>
              Salvar e adicionar outro
            </Button>
          )}
          <Button type="submit" variant="primary" disabled={actions.pending}>
            {actions.pending ? "Salvando…" : "Salvar"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
