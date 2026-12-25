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
});

export type Guest = z.infer<typeof guestSchema>;
