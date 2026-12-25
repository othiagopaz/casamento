/**
 * Importa a planilha do casamento (.xlsx) para o banco do app.
 *
 *   pnpm importar-planilha caminho/para/Wedding.xlsx [--substituir]
 *
 * Grava no Postgres quando DATABASE_URL está definida (por exemplo em .env.local);
 * sem ela, grava no arquivo local .data/db.json.
 */
import ExcelJS from "exceljs";

import { type CollectionName, type DocInput, collections } from "../src/lib/collections";
import { getStore } from "../src/lib/store";
import { SETTINGS_ID } from "../src/modules/ajustes/schema";
import type { QuoteItemKind } from "../src/modules/orcamentos/schema";

// A fresh local database starts empty here instead of with the fictional sample data.
process.env.CASAMENTO_SEM_DADOS_DE_EXEMPLO = "1";

type Sheet = ExcelJS.Worksheet;
type Imported = { [C in CollectionName]?: DocInput<C>[] };

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLowerCase();

function cellText(cell: ExcelJS.Cell): string {
  const value = cell.value;
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object") {
    if ("richText" in value) return value.richText.map((part) => part.text).join("").trim();
    if ("hyperlink" in value) return String(value.hyperlink ?? value.text ?? "").trim();
    if ("result" in value) return String(value.result ?? "").trim();
    return "";
  }
  return String(value).trim();
}

function cellNumber(cell: ExcelJS.Cell): number | null {
  const value = cell.value;
  if (typeof value === "number") return value;
  if (value && typeof value === "object" && "result" in value && typeof value.result === "number") {
    return value.result;
  }
  return null;
}

function cellDate(cell: ExcelJS.Cell): string | null {
  return cell.value instanceof Date ? cell.value.toISOString().slice(0, 10) : null;
}

function rows(sheet: Sheet, fromRow: number): ExcelJS.Row[] {
  const result: ExcelJS.Row[] = [];
  for (let index = fromRow; index <= sheet.rowCount; index++) {
    const row = sheet.getRow(index);
    if (row.cellCount > 0 && row.hasValues) result.push(row);
  }
  return result;
}

function headers(sheet: Sheet, rowNumber: number): { column: number; label: string }[] {
  const result: { column: number; label: string }[] = [];
  sheet.getRow(rowNumber).eachCell((cell, column) => {
    const label = cellText(cell);
    if (label) result.push({ column, label });
  });
  return result;
}

const PER_GUEST_LABELS = new Set(
  [
    "Jantar",
    "Entrada recepção",
    "Ilha gastronômica",
    "Finger food",
    "Antepastos",
    "Soft drinks",
    "Alcóolicas",
    "Chopp",
    "Pacote bebidas",
    "Pacote",
  ].map(normalize),
);
const PER_UNIT_LABELS = new Set(["Doces", "Macarons"].map(normalize));
const NOTE_LABELS = new Set(["Observação", "Observações", "Obs"].map(normalize));
const TOTAL_LABELS = new Set(["Total"].map(normalize));

function kindFor(label: string): QuoteItemKind {
  const key = normalize(label);
  if (PER_GUEST_LABELS.has(key)) return "perGuest";
  if (PER_UNIT_LABELS.has(key)) return "perUnit";
  return "fixed";
}

const YES_NO: Record<string, string> = { s: "Sim", n: "Não" };

type QuoteSheetResult = {
  template: { label: string; kind: QuoteItemKind }[];
  quotes: Omit<DocInput<"quotes">, "categoryId">[];
};

/** Reads a "one supplier per row" comparison table whose header is at `headerRow`. */
function readQuoteTable(sheet: Sheet, headerRow: number): QuoteSheetResult {
  const columns = headers(sheet, headerRow);
  const supplierColumn = columns[0]?.column ?? 1;
  const itemColumns = columns.filter(
    ({ column, label }) =>
      column !== supplierColumn && !NOTE_LABELS.has(normalize(label)) && !TOTAL_LABELS.has(normalize(label)),
  );
  const lastHeaderColumn = Math.max(supplierColumn, ...columns.map(({ column }) => column));
  const template = itemColumns.map(({ label }) => ({ label, kind: kindFor(label) }));

  const quotes: QuoteSheetResult["quotes"] = [];
  const strayNotes: string[] = [];
  let tableEnded = false;
  let previousRowNumber = headerRow;

  for (const row of rows(sheet, headerRow + 1)) {
    const supplier = cellText(row.getCell(supplierColumn));
    const otherCells = columns.filter(({ column }) => column !== supplierColumn && cellText(row.getCell(column)));
    if (row.number - previousRowNumber > 1 && otherCells.length === 0) tableEnded = true;
    previousRowNumber = row.number;
    if (!supplier) continue;
    if (tableEnded) {
      strayNotes.push(supplier);
      continue;
    }

    const notes: string[] = [];
    let quotedTotal: number | null = null;
    const items: NonNullable<DocInput<"quotes">["items"]> = [];

    for (const { column, label } of columns) {
      if (column === supplierColumn) continue;
      const cell = row.getCell(column);
      const text = cellText(cell);
      const amount = cellNumber(cell);
      const key = normalize(label);
      if (NOTE_LABELS.has(key)) {
        if (text) notes.push(text);
      } else if (TOTAL_LABELS.has(key)) {
        quotedTotal = amount;
      } else if (amount !== null) {
        items.push({ id: crypto.randomUUID(), label, kind: kindFor(label), amount });
      } else if (text) {
        items.push({ id: crypto.randomUUID(), label, kind: "info", note: YES_NO[normalize(text)] ?? text });
      } else {
        items.push({ id: crypto.randomUUID(), label, kind: kindFor(label) });
      }
    }
    row.eachCell((cell, column) => {
      if (column > lastHeaderColumn && cellText(cell)) notes.push(cellText(cell));
    });
    quotes.push({ supplier, items, quotedTotal, notes: notes.join("\n") });
  }

  for (const note of strayNotes) {
    for (const quote of quotes) {
      quote.notes = [quote.notes, note].filter(Boolean).join("\n");
      for (const item of quote.items ?? []) {
        if (item.kind !== "perUnit") continue;
        const prefix = normalize(item.label).slice(0, 3);
        const match = normalize(note).match(new RegExp(`(\\d+)\\s+${prefix}`));
        if (match) item.quantity = Number(match[1]);
      }
    }
  }
  return { template, quotes };
}

const TRACKING_PARAM =
  /^(utm_|gclid|gclsrc|gad_|gbraid|wbraid|adgroupid|adtype|campaignid|creative|device|extensionid|feeditemid|keyword|loc_|matchtype|merchant_id|network|param\d|placement|product_|target)/;

function cleanUrl(raw: string): string {
  try {
    const url = new URL(raw);
    for (const key of [...url.searchParams.keys()]) {
      if (TRACKING_PARAM.test(key)) url.searchParams.delete(key);
    }
    return url.toString();
  } catch {
    return raw;
  }
}

function importWorkbook(workbook: ExcelJS.Workbook): { data: Imported; skippedSheets: string[] } {
  const sheets = new Map(workbook.worksheets.map((sheet) => [normalize(sheet.name), sheet]));
  const take = (name: string) => {
    const sheet = sheets.get(normalize(name));
    sheets.delete(normalize(name));
    return sheet;
  };
  const data: Imported = {};

  // Convidados (+ Padrinhos, que é só um recorte da mesma lista)
  const guestSheet = take("Convidados");
  const guests: DocInput<"guests">[] = [];
  if (guestSheet) {
    for (const row of rows(guestSheet, 2)) {
      const name = cellText(row.getCell(1));
      if (!name) continue;
      const category = cellText(row.getCell(2));
      const sex = cellText(row.getCell(5)).toUpperCase();
      guests.push({
        name,
        category: normalize(category) === "familia" ? "Família" : category,
        side: cellText(row.getCell(3)),
        isAttendant: normalize(cellText(row.getCell(4))) === "s",
        sex: sex === "M" || sex === "H" ? sex : "",
        sandalSize: cellText(row.getCell(6)),
      });
    }
  }
  const attendantSheet = take("Padrinhos");
  if (attendantSheet) {
    for (const row of rows(attendantSheet, 2)) {
      const name = cellText(row.getCell(1));
      if (!name) continue;
      const guest = guests.find((candidate) => normalize(candidate.name) === normalize(name));
      if (guest) guest.isAttendant = true;
      else {
        guests.push({
          name,
          category: cellText(row.getCell(2)),
          side: cellText(row.getCell(3)),
          isAttendant: true,
        });
      }
    }
  }
  data.guests = guests;

  const sides = [...new Set(guests.map((guest) => guest.side).filter(Boolean))];
  data.settings = [{ partner1: sides[0] ?? "", partner2: sides[1] ?? "" }];

  // Orçamentos: cada aba de fornecedores vira uma categoria
  const quoteCategories: (DocInput<"quoteCategories"> & { id: string })[] = [];
  const quotes: DocInput<"quotes">[] = [];
  const addCategory = (name: string, table: QuoteSheetResult | null) => {
    const id = crypto.randomUUID();
    quoteCategories.push({ id, name, order: quoteCategories.length + 1, template: table?.template ?? [] });
    for (const quote of table?.quotes ?? []) quotes.push({ ...quote, categoryId: id });
  };
  const quoteSheets: [sheetName: string, categoryName: string, headerRow: number][] = [
    ["Local", "Local", 1],
    ["Gastronomia", "Gastronomia", 1],
    ["Dia da noiva", "Penteado", 2],
    ["DJ", "DJ", 1],
    ["Foto e vídeo", "Foto e vídeo", 1],
    ["Doces", "Doces", 1],
    ["Decoração", "Decoração", 1],
  ];
  for (const [sheetName, categoryName, headerRow] of quoteSheets) {
    const sheet = take(sheetName);
    if (!sheet) continue;
    const sectionTitle = headerRow > 1 ? cellText(sheet.getRow(1).getCell(1)) : "";
    addCategory(sectionTitle || categoryName, readQuoteTable(sheet, headerRow));
  }
  data.quoteCategories = quoteCategories;
  data.quotes = quotes;

  // Músicas: cada coluna é um momento, cada linha abaixo é uma opção
  const songSheet = take("Músicas");
  if (songSheet) {
    data.songMoments = headers(songSheet, 1).map(({ column, label }, index) => {
      const songs = rows(songSheet, 2)
        .map((row) => cellText(row.getCell(column)))
        .filter(Boolean)
        .map((title) => ({ id: crypto.randomUUID(), title }));
      return { name: label, order: index + 1, songs, chosenSongId: songs.length === 1 ? songs[0].id : "" };
    });
  }

  // Maquiagem: linhas com data são makes do diário; as outras são produtos da nécessaire
  const makeupSheet = take("Maquiagem");
  if (makeupSheet) {
    const stepColumns = headers(makeupSheet, 1).filter(({ column }) => column > 1);
    const steps = stepColumns.map(({ column, label }, index) => ({
      id: crypto.randomUUID(),
      column,
      name: label,
      order: index + 1,
      products: [] as { id: string; name: string }[],
    }));
    const looks: DocInput<"makeupLooks">[] = [];
    for (const row of rows(makeupSheet, 2)) {
      const date = cellDate(row.getCell(1));
      const picks: Record<string, string> = {};
      for (const step of steps) {
        const product = cellText(row.getCell(step.column));
        if (!product) continue;
        if (!step.products.some((known) => normalize(known.name) === normalize(product))) {
          step.products.push({ id: crypto.randomUUID(), name: product });
        }
        picks[step.id] = product;
      }
      if (date) looks.push({ date, picks });
    }
    // The store accepts an explicit id, which the looks above already reference.
    data.makeupSteps = steps.map(({ id, name, order, products }) => ({ id, name, order, products }));
    data.makeupLooks = looks;
  }

  // Caixa dos padrinhos: linha 1 = itens, linha 2 = preços, textos soltos = grupos e links
  const giftSheet = [...sheets.entries()].find(([name]) => name.startsWith("caixa"));
  if (giftSheet) {
    sheets.delete(giftSheet[0]);
    const sheet = giftSheet[1];
    const items: DocInput<"giftBoxItems">[] = headers(sheet, 1).map(({ column, label }) => ({
      name: label,
      unitCost: cellNumber(sheet.getRow(2).getCell(column)),
    }));
    const groups: DocInput<"giftBoxGroups">[] = [];
    for (const row of rows(sheet, 3)) {
      const text = cellText(row.getCell(1));
      const group = text.match(/^(\d+)\s+(?:unidades?\s+)?(.+)$/i);
      if (/^https?:\/\//.test(text)) {
        const target = items.find((item) =>
          normalize(item.name)
            .split(/\s+/)
            .some((word) => word.length >= 5 && normalize(text).includes(word)),
        );
        if (target) target.link = cleanUrl(text);
      } else if (group) {
        const label = group[2].trim();
        groups.push({ label: label.charAt(0).toUpperCase() + label.slice(1), count: Number(group[1]) });
      }
    }
    data.giftBoxItems = items;
    data.giftBoxGroups = groups;
  }

  return { data, skippedSheets: [...sheets.values()].map((sheet) => sheet.name) };
}

async function main() {
  const args = process.argv.slice(2);
  const replace = args.includes("--substituir");
  const filePath = args.find((arg) => !arg.startsWith("--"));
  if (!filePath) {
    console.error("Uso: pnpm importar-planilha caminho/para/planilha.xlsx [--substituir]");
    process.exit(1);
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);
  const { data, skippedSheets } = importWorkbook(workbook);

  const store = getStore();
  const names = (Object.keys(data) as CollectionName[]).filter((name) => name !== "settings");

  if (!replace) {
    const occupied: string[] = [];
    for (const name of names) if ((await store.list(name)).length > 0) occupied.push(name);
    if (occupied.length > 0) {
      console.error(
        `Já existem dados em: ${occupied.join(", ")}.\n` +
          "Rode de novo com --substituir para APAGAR o que está lá e importar a planilha.",
      );
      process.exit(1);
    }
  }

  for (const name of names) {
    const parsed = (data[name] ?? []).map((item) => {
      const { id, ...rest } = item as { id?: string } & Record<string, unknown>;
      return { id, data: collections[name].parse(rest) as Record<string, unknown> };
    });
    await store.clear(name);
    const withId = parsed.filter((item) => item.id);
    for (const item of withId) await store.insert(name, item.data, item.id);
    await store.insertMany(
      name,
      parsed.filter((item) => !item.id).map((item) => item.data),
    );
    console.log(`${name.padEnd(16)} ${parsed.length}`);
  }

  const importedSettings = data.settings?.[0];
  const currentSettings = await store.get("settings", SETTINGS_ID);
  const hasNames = Boolean(currentSettings?.data.partner1 || currentSettings?.data.partner2);
  if (importedSettings && (!hasNames || replace)) {
    const merged = collections.settings.parse({ ...currentSettings?.data, ...importedSettings }) as Record<
      string,
      unknown
    >;
    if (currentSettings) await store.replace("settings", SETTINGS_ID, merged);
    else await store.insert("settings", merged, SETTINGS_ID);
    console.log(`${"settings".padEnd(16)} nomes do casal atualizados`);
  }

  if (skippedSheets.length > 0) {
    console.log(`\nAbas que este importador não conhece (não importadas): ${skippedSheets.join(", ")}`);
  }
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
