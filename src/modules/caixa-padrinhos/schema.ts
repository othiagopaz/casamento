import { z } from "zod";

export const giftBoxItemSchema = z.object({
  name: z.string().trim().min(1, "Informe o item").max(100),
  unitCost: z.number().min(0).nullable().default(null),
  included: z.boolean().default(true),
  link: z.string().trim().max(1000).default(""),
  note: z.string().trim().max(300).default(""),
});

export type GiftBoxItem = z.infer<typeof giftBoxItemSchema>;

export const giftBoxGroupSchema = z.object({
  label: z.string().trim().min(1, "Dê um nome para o grupo").max(60),
  count: z.number().int().min(0).max(1000).default(0),
});

export type GiftBoxGroup = z.infer<typeof giftBoxGroupSchema>;
