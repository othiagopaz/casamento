import type { CollectionName, DocInput } from "../collections";
import { makeupProductResultKey } from "@/modules/maquiagem/schema";

type DemoData = { [C in CollectionName]: (DocInput<C> & { id?: string })[] };

// Fictional data for local development and automated agents. Real data lives only in the database.
export const demoData: DemoData = {
  settings: [{ id: "geral", partner1: "Ana", partner2: "Beto", weddingDate: "2027-09-18" }],
  guests: [
    { name: "Carla Exemplo", category: "Família", side: "Ana", sex: "M", isAttendant: true, sandalSize: "37/38" },
    { name: "Diego Exemplo", category: "Família", side: "Ana", sex: "H" },
    { name: "Elisa Modelo", category: "Amigo", side: "Ana", sex: "M", sandalSize: "35/36" },
    { name: "Fábio Modelo", category: "Amigo", side: "Beto", sex: "H", isAttendant: true },
    { name: "Gina Teste", category: "Família", side: "Beto", sex: "M", notes: "Vegetariana" },
    { name: "Hugo Teste", category: "Amigo", side: "Beto", sex: "H" },
    { name: "Igor Suplente", category: "Trabalho", side: "Ana", sex: "H", reserve: true },
    { name: "Júlia Suplente", category: "Amigo", side: "Beto", sex: "M", reserve: true, notes: "Entra se abrir vaga" },
  ],
  quoteCategories: [
    {
      id: "demo-local",
      name: "Local",
      order: 1,
      template: [
        { label: "Espaço", kind: "fixed" },
        { label: "Equipe", kind: "fixed" },
        { label: "Jantar", kind: "perGuest" },
        { label: "Bebidas", kind: "perGuest" },
      ],
    },
    { id: "demo-doces", name: "Doces", order: 2, template: [{ label: "Docinhos", kind: "perUnit" }] },
    { id: "demo-foto", name: "Foto e vídeo", order: 3 },
  ],
  quotes: [
    {
      categoryId: "demo-local",
      supplier: "Espaço Jardim",
      status: "favorito",
      items: [
        { id: "demo-i1", label: "Espaço", kind: "fixed", amount: 12000 },
        { id: "demo-i2", label: "Equipe", kind: "fixed", amount: 6500 },
        { id: "demo-i3", label: "Jantar", kind: "perGuest", amount: 180 },
        { id: "demo-i4", label: "Bebidas", kind: "info", note: "Cortesia" },
      ],
      notes: "Inclui mesas, cadeiras e iluminação.",
    },
    {
      categoryId: "demo-local",
      supplier: "Casa do Lago",
      items: [
        { id: "demo-i5", label: "Espaço", kind: "fixed", amount: 15000 },
        { id: "demo-i6", label: "Jantar", kind: "perGuest", amount: 150 },
        { id: "demo-i7", label: "Bebidas", kind: "perGuest", amount: 45 },
      ],
    },
    {
      categoryId: "demo-doces",
      supplier: "Doceria Modelo",
      status: "fechado",
      items: [{ id: "demo-i8", label: "Docinhos", kind: "perUnit", amount: 4.5, quantity: 300 }],
    },
  ],
  songMoments: [
    {
      name: "Entrada da noiva",
      order: 1,
      songs: [
        { id: "demo-s1", title: "Música exemplo A" },
        { id: "demo-s2", title: "Música exemplo B" },
      ],
      chosenSongId: "demo-s1",
    },
    { name: "Valsa", order: 2, songs: [{ id: "demo-s3", title: "Música exemplo C" }] },
    { name: "Saída dos noivos", order: 3 },
  ],
  makeupSteps: [
    {
      id: "demo-hidratante",
      name: "Hidratante",
      order: 1,
      products: [{ id: "demo-p1", name: "Marca A", availability: "have" }],
    },
    {
      id: "demo-base",
      name: "Base",
      order: 2,
      products: [
        { id: "demo-p2", name: "Marca B", availability: "have" },
        { id: "demo-p3", name: "Marca C", availability: "not-have" },
      ],
    },
    {
      id: "demo-blush",
      name: "Blush",
      order: 3,
      products: [{ id: "demo-p4", name: "Marca D", availability: "have" }],
    },
  ],
  makeupLooks: [
    {
      date: "2026-12-20",
      title: "Teste 1",
      picks: { "demo-hidratante": ["Marca A"], "demo-base": ["Marca B", "Marca C"], "demo-blush": ["Marca D"] },
      productResults: {
        [makeupProductResultKey("demo-hidratante", "Marca A")]: "approved",
        [makeupProductResultKey("demo-base", "Marca B")]: "approved",
        [makeupProductResultKey("demo-base", "Marca C")]: "rejected",
        [makeupProductResultKey("demo-blush", "Marca D")]: "approved",
      },
      rating: 4,
      result: "rejected",
      notes: "A base ficou ótima, o blush sumiu rápido.",
    },
  ],
  giftBoxItems: [
    { name: "Macarons (4 un.)", unitCost: 40 },
    { name: "Espumante", unitCost: 14 },
    { name: "Chaveiro", unitCost: null, included: false },
  ],
  giftBoxGroups: [
    { label: "Padrinhos", count: 12 },
    { label: "Pais", count: 4 },
  ],
  funds: [
    { id: "demo-caixinha-ana", name: "Reserva da Ana", owner: "Ana", monthlyRate: 0.9, order: 1 },
    { id: "demo-caixinha-beto", name: "Reserva do Beto", owner: "Beto", monthlyRate: 0.8, order: 2 },
  ],
  fundEntries: [
    { fundId: "demo-caixinha-ana", kind: "contribution", date: "2026-10-05", amount: 8000, note: "Reserva inicial" },
    { fundId: "demo-caixinha-beto", kind: "contribution", date: "2026-10-05", amount: 6000, note: "Reserva inicial" },
    { fundId: "demo-caixinha-ana", kind: "interest", date: "2026-10-30", amount: 61.2 },
    { fundId: "demo-caixinha-ana", kind: "contribution", date: "2026-11-05", amount: 2000 },
    { fundId: "demo-caixinha-beto", kind: "contribution", date: "2026-11-05", amount: 2500 },
    { fundId: "demo-caixinha-ana", kind: "interest", date: "2026-11-30", amount: 88.4 },
    { fundId: "demo-caixinha-beto", kind: "interest", date: "2026-11-30", amount: 52.1 },
    { fundId: "demo-caixinha-ana", kind: "contribution", date: "2026-12-05", amount: 2000 },
    { fundId: "demo-caixinha-beto", kind: "contribution", date: "2026-12-05", amount: 2500 },
    { fundId: "demo-caixinha-ana", kind: "contribution", date: "2027-01-05", amount: 2000, done: false },
    { fundId: "demo-caixinha-beto", kind: "contribution", date: "2027-01-05", amount: 2500, done: false },
    { fundId: "demo-caixinha-ana", kind: "contribution", date: "2027-02-05", amount: 2000, done: false },
    { fundId: "demo-caixinha-beto", kind: "contribution", date: "2027-02-05", amount: 2500, done: false },
  ],
  transfers: [
    {
      fromFundId: "demo-caixinha-ana",
      toFundId: "demo-caixinha-beto",
      date: "2026-12-12",
      amount: 1000,
      note: "Acerto do sinal do espaço",
      done: true,
    },
  ],
  payments: [
    { description: "Espaço Jardim — sinal", amount: 6000, dueDate: "2026-12-10", paid: true },
    { description: "Doceria Modelo", amount: 1350, dueDate: "2027-02-20", fundIds: ["demo-caixinha-beto"] },
    { description: "Espaço Jardim — parcela final", amount: 30500, dueDate: "2027-08-18" },
  ],
};
