export type StoredDoc = {
  id: string;
  collection: string;
  data: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

export interface Store {
  list(collection: string): Promise<StoredDoc[]>;
  get(collection: string, id: string): Promise<StoredDoc | null>;
  insert(collection: string, data: Record<string, unknown>, id?: string): Promise<StoredDoc>;
  insertMany(collection: string, items: Record<string, unknown>[]): Promise<number>;
  replace(collection: string, id: string, data: Record<string, unknown>): Promise<StoredDoc | null>;
  remove(collection: string, id: string): Promise<boolean>;
  clear(collection: string): Promise<number>;
}
