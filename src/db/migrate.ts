import path from "node:path";
import { db, usingPglite } from "./index";

/** Applies SQL migrations from /drizzle. Safe to run repeatedly. */
export async function runMigrations() {
  const migrationsFolder = path.join(process.cwd(), "drizzle");
  if (usingPglite) {
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await migrate(db as any, { migrationsFolder });
  } else {
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    await migrate(db, { migrationsFolder });
  }
}
