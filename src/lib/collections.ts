import { z } from "zod";

import { settingsSchema } from "@/modules/ajustes/schema";
import { giftBoxGroupSchema, giftBoxItemSchema } from "@/modules/caixa-padrinhos/schema";
import { guestSchema } from "@/modules/convidados/schema";
import { fundEntrySchema, fundSchema, paymentSchema, transferSchema } from "@/modules/financeiro/schema";
import { makeupLookSchema, makeupStepSchema } from "@/modules/maquiagem/schema";
import { songMomentSchema } from "@/modules/musicas/schema";
import { quoteCategorySchema, quoteSchema } from "@/modules/orcamentos/schema";

z.config(z.locales.pt());

export const collections = {
  settings: settingsSchema,
  guests: guestSchema,
  quoteCategories: quoteCategorySchema,
  quotes: quoteSchema,
  songMoments: songMomentSchema,
  makeupSteps: makeupStepSchema,
  makeupLooks: makeupLookSchema,
  giftBoxItems: giftBoxItemSchema,
  giftBoxGroups: giftBoxGroupSchema,
  funds: fundSchema,
  fundEntries: fundEntrySchema,
  payments: paymentSchema,
  transfers: transferSchema,
} as const;

export type CollectionName = keyof typeof collections;

export type DocData<C extends CollectionName> = z.output<(typeof collections)[C]>;
export type DocInput<C extends CollectionName> = z.input<(typeof collections)[C]>;

export type Doc<C extends CollectionName> = DocData<C> & {
  id: string;
  createdAt: string;
  updatedAt: string;
};

export function isCollectionName(value: string): value is CollectionName {
  return Object.prototype.hasOwnProperty.call(collections, value);
}
