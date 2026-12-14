import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { clan } from "@/db/schema";

/** The clan's own details, shown to everyone in it. */
export async function getClanInfo(clanId: string) {
  const [row] = await db
    .select({ id: clan.id, name: clan.name, track: clan.track, description: clan.description })
    .from(clan)
    .where(eq(clan.id, clanId));
  return row ?? null;
}
