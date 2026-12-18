import { drizzle as drizzlePostgres, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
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

function connect(): Database {
  const url = process.env.DATABASE_URL;
  if (url) {
    const client = postgres(url, {
      prepare: false, // required for pooled connections (Neon, Supabase pgbouncer)
      max: Number(process.env.DATABASE_POOL_MAX ?? 5),
      idle_timeout: 20,
      connect_timeout: 10,
    });
    return drizzlePostgres(client, { schema });
  }
  if (!store.pglite) {
    const dir = path.join(/*turbopackIgnore: true*/ process.cwd(), ".data", "pglite");
    mkdirSync(dir, { recursive: true });
    store.pglite = new PGlite(dir);
  }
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
