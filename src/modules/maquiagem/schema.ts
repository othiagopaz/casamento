import { z } from "zod";

export const makeupResultSchema = z.enum(["unrated", "approved", "rejected"]);
export type MakeupResult = z.infer<typeof makeupResultSchema>;

export function makeupProductResultKey(stepId: string, productName: string) {
  return JSON.stringify([stepId, productName]);
}

export const makeupProductSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, "Informe o produto").max(80),
  availability: z.enum(["unknown", "have", "not-have"]).default("unknown"),
});

export type MakeupProduct = z.infer<typeof makeupProductSchema>;

export const makeupStepSchema = z.object({
  name: z.string().trim().min(1, "Dê um nome para a etapa").max(60),
  order: z.number().default(0),
  products: z.array(makeupProductSchema).max(40).default([]),
});

export type MakeupStep = z.infer<typeof makeupStepSchema>;

const makeupPicksSchema = z.preprocess(
  (value) => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) return value;
    return Object.fromEntries(
      Object.entries(value).map(([stepId, products]) => [stepId, typeof products === "string" ? [products] : products]),
    );
  },
  z.record(z.string(), z.array(z.string().trim().max(80)).max(40)).default({}),
);

export const makeupLookSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data"),
  title: z.string().trim().max(80).default(""),
  picks: makeupPicksSchema,
  productResults: z.record(z.string(), makeupResultSchema).default({}),
  rating: z.number().int().min(0).max(5).default(0),
  result: makeupResultSchema.default("unrated"),
  notes: z.string().trim().max(1000).default(""),
});

export type MakeupLook = z.infer<typeof makeupLookSchema>;
