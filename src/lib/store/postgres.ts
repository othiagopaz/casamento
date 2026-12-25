import postgres from "postgres";

import type { Store, StoredDoc } from "./types";

type Row = {
  id: string;
  collection: string;
  data: Record<string, unknown>;
  created_at: Date;
  updated_at: Date;
};

const toDoc = (row: Row): StoredDoc => ({
  id: row.id,
  collection: row.collection,
  data: row.data,
  createdAt: row.created_at.toISOString(),
  updatedAt: row.updated_at.toISOString(),
});

export function createPostgresStore(connectionString: string): Store {
  // prepare:false keeps this working behind a transaction pooler (Neon, Supabase).
  const sql = postgres(connectionString, {
    max: 5,
    idle_timeout: 20,
    prepare: false,
    onnotice: () => undefined,
  });

  let schemaReady: Promise<void> | null = null;
  const ready = () => {
    schemaReady ??= (async () => {
      await sql`
        create table if not exists docs (
          id text primary key,
          collection text not null,
          data jsonb not null,
          created_at timestamptz not null default now(),
          updated_at timestamptz not null default now()
        )`;
      await sql`create index if not exists docs_collection_idx on docs (collection, created_at, id)`;
    })().catch((error) => {
      schemaReady = null;
      throw error;
    });
    return schemaReady;
  };

  return {
    async list(collection) {
      await ready();
      const rows = await sql<Row[]>`
        select * from docs where collection = ${collection} order by created_at, id`;
      return rows.map(toDoc);
    },

    async get(collection, id) {
      await ready();
      const rows = await sql<Row[]>`
        select * from docs where collection = ${collection} and id = ${id}`;
      return rows[0] ? toDoc(rows[0]) : null;
    },

    async insert(collection, data, id) {
      await ready();
      const rows = await sql<Row[]>`
        insert into docs (id, collection, data)
        values (${id ?? crypto.randomUUID()}, ${collection}, ${sql.json(data as never)})
        returning *`;
      return toDoc(rows[0]);
    },

    async insertMany(collection, items) {
      await ready();
      if (items.length === 0) return 0;
      const base = Date.now();
      // One millisecond apart so the list keeps the order the items were given in.
      const rows = items.map((data, index) => ({
        id: crypto.randomUUID(),
        collection,
        data: sql.json(data as never),
        created_at: new Date(base + index),
        updated_at: new Date(base + index),
      }));
      await sql`insert into docs ${sql(rows as never)}`;
      return items.length;
    },

    async replace(collection, id, data) {
      await ready();
      const rows = await sql<Row[]>`
        update docs set data = ${sql.json(data as never)}, updated_at = now()
        where collection = ${collection} and id = ${id}
        returning *`;
      return rows[0] ? toDoc(rows[0]) : null;
    },

    async remove(collection, id) {
      await ready();
      const result = await sql`delete from docs where collection = ${collection} and id = ${id}`;
      return result.count > 0;
    },

    async clear(collection) {
      await ready();
      const result = await sql`delete from docs where collection = ${collection}`;
      return result.count;
    },
  };
}
