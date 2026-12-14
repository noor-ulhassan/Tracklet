/**
 * Applies migrations in /drizzle. Runs before every Vercel build (see "vercel-build").
 * Prefers the direct connection Neon provides, since migrations don't belong on a pooler.
 */
async function main() {
  if (process.env.VERCEL && !process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set. Add a Postgres database (Vercel Storage > Neon) to the project, then redeploy.");
  }
  if (process.env.DATABASE_URL_UNPOOLED) process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED;

  // Imported after the env is settled: the client reads DATABASE_URL when it loads.
  const { runMigrations } = await import("../src/db/migrate");
  await runMigrations();
  console.log(`Migrations applied to ${process.env.DATABASE_URL ? "DATABASE_URL" : "local PGlite (.data/pglite)"}.`);
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
