import { drizzle as drizzlePostgres, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import type { PGlite } from "@electric-sql/pglite";
import { mkdirSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * With DATABASE_URL set (Neon, Supabase, any Postgres) we connect over the wire.
 * Without it we run PGlite, an embedded Postgres stored in .data/, so local
 * development needs no database server at all.
 */
export type Database = PostgresJsDatabase<typeof schema>;

type Cache = { db?: Database; pglite?: PGlite };
const cache = globalThis as unknown as { __trackletDb?: Cache };
const store: Cache = (cache.__trackletDb ??= {});

export const usingPglite = !process.env.DATABASE_URL;

/**
 * Prepared statements halve the trips per query, but a transaction pooler has to support them.
 * Neon's does. Other hosts keep the safe setting unless DATABASE_PREPARE=true.
 */
function canPrepare(url: string) {
  if (process.env.DATABASE_PREPARE) return process.env.DATABASE_PREPARE === "true";
  try {
    return new URL(url).hostname.endsWith(".neon.tech");
  } catch {
    return false;
  }
}

function connect(): Database {
  const url = process.env.DATABASE_URL;
  if (url) {
    const client = postgres(url, {
      prepare: canPrepare(url),
      max: Number(process.env.DATABASE_POOL_MAX ?? 8),
      // Opening a connection takes several trips, so keep it between page views.
      idle_timeout: 120,
      connect_timeout: 10,
    });
    return drizzlePostgres(client, { schema });
  }
  // Loaded only for local development, so production never parses the embedded database.
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { drizzle: drizzlePglite } = require("drizzle-orm/pglite") as typeof import("drizzle-orm/pglite");
  if (!store.pglite) {
    const { PGlite: Embedded } = require("@electric-sql/pglite") as typeof import("@electric-sql/pglite");
    const dir = path.join(/*turbopackIgnore: true*/ process.cwd(), ".data", "pglite");
    mkdirSync(dir, { recursive: true });
    store.pglite = new Embedded(dir);
  }
  /* eslint-enable @typescript-eslint/no-require-imports */
  return drizzlePglite(store.pglite, { schema }) as unknown as Database;
}

/**
 * Connects on first use rather than on import, so `next build` workers that
 * only import this module never open the local database.
 */
export const db: Database = new Proxy({} as Database, {
  get(_target, prop) {
    const real = (store.db ??= connect());
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});
export { schema };
