import path from "node:path";

import { createFileStore } from "./file";
import { createPostgresStore } from "./postgres";
import type { Store } from "./types";

export type { Store, StoredDoc } from "./types";

const globalForStore = globalThis as unknown as { casamentoStore?: Store };

function createStore(): Store {
  const connectionString = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
  if (connectionString) return createPostgresStore(connectionString);

  if (process.env.VERCEL_ENV === "preview") {
    // Previews without a database show the fictional sample data, kept in the function's scratch disk.
    return createFileStore(path.join("/tmp", "casamento", "db.json"));
  }
  if (process.env.VERCEL) {
    throw new Error(
      "DATABASE_URL não está configurada. Conecte um banco Postgres ao projeto na Vercel.",
    );
  }
  return createFileStore(path.join(process.cwd(), ".data", "db.json"));
}

export function getStore(): Store {
  globalForStore.casamentoStore ??= createStore();
  return globalForStore.casamentoStore;
}
