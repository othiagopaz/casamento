import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

import { demoData } from "./demo-data";
import type { Store, StoredDoc } from "./types";

type FileContents = { docs: StoredDoc[] };

function seedFromDemoData(): FileContents {
  const base = Date.now();
  let offset = 0;
  const docs: StoredDoc[] = [];
  for (const [collection, items] of Object.entries(demoData)) {
    for (const item of items) {
      const { id, ...data } = item as { id?: string } & Record<string, unknown>;
      const timestamp = new Date(base + offset++).toISOString();
      docs.push({
        id: id ?? crypto.randomUUID(),
        collection,
        data,
        createdAt: timestamp,
        updatedAt: timestamp,
      });
    }
  }
  return { docs };
}

export function createFileStore(filePath: string): Store {
  let queue: Promise<unknown> = Promise.resolve();

  async function read(): Promise<FileContents> {
    try {
      return JSON.parse(await readFile(filePath, "utf8")) as FileContents;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      const seeded = process.env.CASAMENTO_SEM_DADOS_DE_EXEMPLO ? { docs: [] } : seedFromDemoData();
      await write(seeded);
      return seeded;
    }
  }

  async function write(contents: FileContents) {
    await mkdir(path.dirname(filePath), { recursive: true });
    const temporary = `${filePath}.${process.pid}.tmp`;
    await writeFile(temporary, JSON.stringify(contents, null, 2));
    await rename(temporary, filePath);
  }

  function exclusive<T>(task: () => Promise<T>): Promise<T> {
    const result = queue.then(task, task);
    queue = result.catch(() => undefined);
    return result;
  }

  const sorted = (docs: StoredDoc[]) =>
    [...docs].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));

  return {
    list: (collection) =>
      exclusive(async () => sorted((await read()).docs.filter((doc) => doc.collection === collection))),

    get: (collection, id) =>
      exclusive(
        async () =>
          (await read()).docs.find((doc) => doc.collection === collection && doc.id === id) ?? null,
      ),

    insert: (collection, data, id) =>
      exclusive(async () => {
        const contents = await read();
        const now = new Date().toISOString();
        const doc: StoredDoc = {
          id: id ?? crypto.randomUUID(),
          collection,
          data,
          createdAt: now,
          updatedAt: now,
        };
        contents.docs.push(doc);
        await write(contents);
        return doc;
      }),

    insertMany: (collection, items) =>
      exclusive(async () => {
        const contents = await read();
        const base = Date.now();
        items.forEach((data, index) => {
          const timestamp = new Date(base + index).toISOString();
          contents.docs.push({
            id: crypto.randomUUID(),
            collection,
            data,
            createdAt: timestamp,
            updatedAt: timestamp,
          });
        });
        await write(contents);
        return items.length;
      }),

    replace: (collection, id, data) =>
      exclusive(async () => {
        const contents = await read();
        const doc = contents.docs.find((item) => item.collection === collection && item.id === id);
        if (!doc) return null;
        doc.data = data;
        doc.updatedAt = new Date().toISOString();
        await write(contents);
        return doc;
      }),

    remove: (collection, id) =>
      exclusive(async () => {
        const contents = await read();
        const remaining = contents.docs.filter(
          (doc) => !(doc.collection === collection && doc.id === id),
        );
        if (remaining.length === contents.docs.length) return false;
        await write({ docs: remaining });
        return true;
      }),

    clear: (collection) =>
      exclusive(async () => {
        const contents = await read();
        const remaining = contents.docs.filter((doc) => doc.collection !== collection);
        await write({ docs: remaining });
        return contents.docs.length - remaining.length;
      }),
  };
}
