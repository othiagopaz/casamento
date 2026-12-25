import { z } from "zod";

export const songSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1, "Informe a música").max(160),
});

export type Song = z.infer<typeof songSchema>;

export const songMomentSchema = z.object({
  name: z.string().trim().min(1, "Dê um nome para o momento").max(80),
  order: z.number().default(0),
  songs: z.array(songSchema).max(40).default([]),
  chosenSongId: z.string().default(""),
});

export type SongMoment = z.infer<typeof songMomentSchema>;
