import { z } from "zod";

export const settingsSchema = z.object({
  partner1: z.string().trim().max(60).default(""),
  partner2: z.string().trim().max(60).default(""),
  weddingDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .or(z.literal(""))
    .default(""),
  guestEstimate: z.number().int().min(0).max(5000).nullable().default(null),
});

export type Settings = z.infer<typeof settingsSchema>;

export const SETTINGS_ID = "geral";
