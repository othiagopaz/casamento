"use client";

import { ChevronDown, ChevronUp, Pencil, Plus, Star, X } from "lucide-react";
import { useState } from "react";

import { Button, Card, EmptyState, ErrorNote, IconButton, Input, PageHeader } from "@/components/ui";
import type { Doc } from "@/lib/collections";
import { cn } from "@/lib/format";
import { useDocActions } from "@/lib/use-doc-actions";

type MomentDoc = Doc<"songMoments">;

const listenUrl = (title: string) => `https://open.spotify.com/search/${encodeURIComponent(title)}`;

export function SongsView({ moments }: { moments: MomentDoc[] }) {
  const actions = useDocActions();
  const [newMoment, setNewMoment] = useState("");
  const decided = moments.filter((moment) => moment.songs.some((song) => song.id === moment.chosenSongId)).length;

  const swap = (index: number, direction: -1 | 1) => {
    const current = moments[index];
    const neighbor = moments[index + direction];
    if (!current || !neighbor) return;
    actions.update("songMoments", current.id, { order: neighbor.order }, () =>
      actions.update("songMoments", neighbor.id, { order: current.order }),
    );
  };

  return (
    <>
      <PageHeader
        title="Músicas"
        description={`${decided} de ${moments.length} momentos com música escolhida. Toque na estrela para escolher.`}
      />
      <ErrorNote error={actions.error} />

      {moments.length === 0 ? (
        <EmptyState title="Nenhum momento ainda">Comece pela entrada da noiva.</EmptyState>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {moments.map((moment, index) => (
            <MomentCard
              key={moment.id}
              moment={moment}
              canMoveUp={index > 0}
              canMoveDown={index < moments.length - 1}
              onMove={(direction) => swap(index, direction)}
            />
          ))}
        </div>
      )}

      <form
        className="mt-6 flex max-w-md gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (!newMoment.trim()) return;
          actions.create(
            "songMoments",
            { name: newMoment, order: Math.max(0, ...moments.map((moment) => moment.order)) + 1 },
            () => setNewMoment(""),
          );
        }}
      >
        <Input
          value={newMoment}
          onChange={(event) => setNewMoment(event.target.value)}
          placeholder="Novo momento (ex.: Corte do bolo)"
          aria-label="Novo momento"
        />
        <Button type="submit" disabled={actions.pending}>
          <Plus className="size-4" />
          Adicionar
        </Button>
      </form>
    </>
  );
}

function MomentCard({
  moment,
  canMoveUp,
  canMoveDown,
  onMove,
}: {
  moment: MomentDoc;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMove: (direction: -1 | 1) => void;
}) {
  const actions = useDocActions();
  const [newSong, setNewSong] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(moment.name);

  const addSong = () => {
    if (!newSong.trim()) return;
    const song = { id: crypto.randomUUID(), title: newSong };
    actions.update(
      "songMoments",
      moment.id,
      {
        songs: [...moment.songs, song],
        chosenSongId: moment.songs.length === 0 ? song.id : moment.chosenSongId,
      },
      () => setNewSong(""),
    );
  };

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-2">
        {renaming ? (
          <form
            className="flex flex-1 gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              actions.update("songMoments", moment.id, { name }, () => setRenaming(false));
            }}
          >
            <Input value={name} onChange={(event) => setName(event.target.value)} autoFocus className="h-9" />
            <Button type="submit" size="sm" className="h-9" disabled={actions.pending}>
              Salvar
            </Button>
          </form>
        ) : (
          <h2 className="min-w-0 truncate font-display text-xl">{moment.name}</h2>
        )}
        <div className="flex shrink-0">
          <IconButton label="Renomear momento" onClick={() => setRenaming((value) => !value)}>
            <Pencil className="size-4" />
          </IconButton>
          <IconButton label="Mover para cima" disabled={!canMoveUp} onClick={() => onMove(-1)}>
            <ChevronUp className="size-4" />
          </IconButton>
          <IconButton label="Mover para baixo" disabled={!canMoveDown} onClick={() => onMove(1)}>
            <ChevronDown className="size-4" />
          </IconButton>
        </div>
      </div>

      <ul className="mt-3 flex flex-col gap-1">
        {moment.songs.map((song) => {
          const chosen = song.id === moment.chosenSongId;
          return (
            <li
              key={song.id}
              className={cn("flex items-center gap-1 rounded-lg pr-1", chosen ? "bg-gold-soft" : "hover:bg-paper")}
            >
              <button
                type="button"
                aria-pressed={chosen}
                aria-label={chosen ? `${song.title} é a escolhida` : `Escolher ${song.title}`}
                disabled={actions.pending}
                onClick={() => actions.update("songMoments", moment.id, { chosenSongId: chosen ? "" : song.id })}
                className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-2 text-left text-[15px]"
              >
                <Star className={cn("size-4 shrink-0", chosen ? "fill-gold text-gold" : "text-muted/50")} />
                <span className={cn("truncate", chosen && "font-medium")}>{song.title}</span>
              </button>
              <a
                href={listenUrl(song.title)}
                target="_blank"
                rel="noreferrer"
                className="shrink-0 rounded px-1.5 py-1 text-xs text-muted underline-offset-4 hover:text-ink hover:underline"
              >
                ouvir
              </a>
              <IconButton
                label={`Remover ${song.title}`}
                disabled={actions.pending}
                onClick={() =>
                  actions.update("songMoments", moment.id, {
                    songs: moment.songs.filter((other) => other.id !== song.id),
                    chosenSongId: chosen ? "" : moment.chosenSongId,
                  })
                }
              >
                <X className="size-4" />
              </IconButton>
            </li>
          );
        })}
      </ul>

      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          addSong();
        }}
      >
        <Input
          value={newSong}
          onChange={(event) => setNewSong(event.target.value)}
          placeholder="Adicionar opção de música"
          aria-label={`Adicionar música para ${moment.name}`}
          className="h-9 text-sm"
        />
        <Button type="submit" size="sm" className="h-9" disabled={actions.pending}>
          <Plus className="size-3.5" />
        </Button>
      </form>
      <ErrorNote error={actions.error} />

      {moment.songs.length === 0 ? (
        <button
          type="button"
          className="mt-3 text-xs text-danger underline-offset-4 hover:underline"
          onClick={() => {
            if (window.confirm(`Excluir o momento ${moment.name}?`)) actions.remove("songMoments", moment.id);
          }}
        >
          Excluir este momento
        </button>
      ) : null}
    </Card>
  );
}
