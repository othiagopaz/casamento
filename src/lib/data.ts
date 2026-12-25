import { type CollectionName, type Doc, collections } from "./collections";
import { type StoredDoc, getStore } from "./store";

function toDoc<C extends CollectionName>(collection: C, stored: StoredDoc): Doc<C> | null {
  const parsed = collections[collection].safeParse(stored.data);
  if (!parsed.success) {
    console.warn(`Registro ignorado em ${collection}/${stored.id}:`, parsed.error.issues[0]?.message);
    return null;
  }
  return {
    ...(parsed.data as object),
    id: stored.id,
    createdAt: stored.createdAt,
    updatedAt: stored.updatedAt,
  } as Doc<C>;
}

export async function listDocs<C extends CollectionName>(collection: C): Promise<Doc<C>[]> {
  const stored = await getStore().list(collection);
  return stored.flatMap((item) => toDoc(collection, item) ?? []);
}

export async function getDoc<C extends CollectionName>(
  collection: C,
  id: string,
): Promise<Doc<C> | null> {
  const stored = await getStore().get(collection, id);
  return stored ? toDoc(collection, stored) : null;
}

export function byOrder<T extends { order: number; createdAt: string }>(docs: T[]): T[] {
  return [...docs].sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt));
}
