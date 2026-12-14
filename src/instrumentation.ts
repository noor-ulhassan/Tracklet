export async function register() {
  // Local development runs on embedded PGlite: bring its schema up to date on boot.
  // Hosted databases are migrated by `npm run db:migrate` during the Vercel build.
  if (process.env.NEXT_RUNTIME === "nodejs" && !process.env.DATABASE_URL) {
    const { runMigrations } = await import("./db/migrate");
    await runMigrations();
  }
}
