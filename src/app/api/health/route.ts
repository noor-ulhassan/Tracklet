import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";

export const dynamic = "force-dynamic";

/** Says whether the app can reach its database, where it runs and how long one trip there takes. */
export async function GET() {
  try {
    await db.execute(sql`select 1`);
    const from = performance.now();
    await db.execute(sql`select 1`);
    return NextResponse.json({ ok: true, region: process.env.VERCEL_REGION ?? "local", databaseMs: Math.round(performance.now() - from) });
  } catch (error) {
    console.error("[health]", error);
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
