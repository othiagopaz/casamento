import { z } from "zod";

const isoDate = z.string().regex(/^20\d{2}-\d{2}-\d{2}$/, "Informe a data");
const amount = z.number("Informe o valor").positive("Informe um valor maior que zero").max(100_000_000);

export const fundSchema = z.object({
  name: z.string().trim().min(1, "Dê um nome para a caixinha").max(60),
  owner: z.string().trim().max(60).default(""),
  monthlyRate: z.number().min(0).max(100).default(0),
  order: z.number().default(0),
});

export type Fund = z.infer<typeof fundSchema>;

export const fundEntrySchema = z.object({
  fundId: z.string().min(1, "Escolha a caixinha"),
  kind: z.enum(["contribution", "interest"]),
  date: isoDate,
  amount,
  note: z.string().trim().max(200).default(""),
  /**
   * Whether a contribution has already entered the fund; `false` is a planned one.
   * `null` is a record from before this mark existed: `recordDone` in cashflow.ts decides.
   */
  done: z.boolean().nullable().default(null),
});

export type FundEntry = z.infer<typeof fundEntrySchema>;

export const transferSchema = z
  .object({
    fromFundId: z.string().min(1, "Escolha de qual caixinha sai"),
    toFundId: z.string().min(1, "Escolha para qual caixinha vai"),
    date: isoDate,
    amount,
    note: z.string().trim().max(200).default(""),
    /** Whether the money has already moved; `false` is a planned transfer. `null` is read like in entries. */
    done: z.boolean().nullable().default(null),
  })
  .refine((transfer) => transfer.fromFundId !== transfer.toFundId, "Escolha duas caixinhas diferentes");

export type Transfer = z.infer<typeof transferSchema>;

export const SPLIT_BETWEEN_FUNDS = "";

export const paymentSchema = z.object({
  description: z.string().trim().min(1, "Descreva a saída").max(120),
  amount,
  dueDate: isoDate,
  fundId: z.string().default(SPLIT_BETWEEN_FUNDS),
  fundIds: z.array(z.string().min(1)).max(50).default([]),
  paid: z.boolean().default(false),
});

export type Payment = z.infer<typeof paymentSchema>;
