import { z } from "zod";

export const quoteItemKinds = ["fixed", "perGuest", "perUnit", "info"] as const;
export type QuoteItemKind = (typeof quoteItemKinds)[number];

export const quoteItemKindLabels: Record<QuoteItemKind, string> = {
  fixed: "Valor fixo",
  perGuest: "Por convidado",
  perUnit: "Por unidade",
  info: "Só informação",
};

export const quoteStatuses = ["cotando", "favorito", "fechado", "descartado"] as const;
export type QuoteStatus = (typeof quoteStatuses)[number];

export const quoteStatusLabels: Record<QuoteStatus, string> = {
  cotando: "Cotando",
  favorito: "Favorito",
  fechado: "Fechado",
  descartado: "Descartado",
};

export const quoteItemSchema = z.object({
  id: z.string().min(1),
  label: z.string().trim().min(1, "Dê um nome para o item").max(80),
  kind: z.enum(quoteItemKinds).default("fixed"),
  amount: z.number().min(0).nullable().default(null),
  quantity: z.number().min(0).nullable().default(null),
  note: z.string().trim().max(300).default(""),
});

export type QuoteItem = z.infer<typeof quoteItemSchema>;

export const quoteSchema = z.object({
  categoryId: z.string().min(1),
  supplier: z.string().trim().min(1, "Informe o fornecedor").max(120),
  status: z.enum(quoteStatuses).default("cotando"),
  items: z.array(quoteItemSchema).max(60).default([]),
  quotedTotal: z.number().min(0).nullable().default(null),
  notes: z.string().trim().max(2000).default(""),
  link: z.string().trim().max(500).default(""),
  contact: z.string().trim().max(200).default(""),
});

export type Quote = z.infer<typeof quoteSchema>;

export const quoteCategorySchema = z.object({
  name: z.string().trim().min(1, "Dê um nome para a categoria").max(60),
  order: z.number().default(0),
  template: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(80),
        kind: z.enum(quoteItemKinds).default("fixed"),
      }),
    )
    .max(60)
    .default([]),
});

export type QuoteCategory = z.infer<typeof quoteCategorySchema>;
