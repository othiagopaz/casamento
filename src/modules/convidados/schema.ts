import { z } from "zod";

export const guestSexOptions = [
  { value: "M", label: "Mulher" },
  { value: "H", label: "Homem" },
] as const;

export const guestSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome").max(120),
  category: z.string().trim().max(40).default(""),
  side: z.string().trim().max(60).default(""),
  isAttendant: z.boolean().default(false),
  sex: z.enum(["", "M", "H"]).default(""),
  sandalSize: z.string().trim().max(10).default(""),
  notes: z.string().trim().max(500).default(""),
  /** On the reserve list: waiting for a place, so not counted as a guest yet. */
  reserve: z.boolean().default(false),
});

export type Guest = z.infer<typeof guestSchema>;
