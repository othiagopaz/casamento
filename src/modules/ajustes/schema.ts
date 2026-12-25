import { z } from "zod";

export const settingsSchema = z.object({
  partner1: z.string().trim().max(60).default(""),
  partner2: z.string().trim().max(60).default(""),
  weddingDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .or(z.literal(""))
    .default(""),
});

export type Settings = z.infer<typeof settingsSchema>;

export const SETTINGS_ID = "geral";
