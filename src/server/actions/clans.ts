"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { clan } from "@/db/schema";
import { run, UserError, zId, zOptionalText } from "@/server/action-utils";
import {
  ACTIVE_CLAN_COOKIE,
  assertAdmin,
  assertClanRole,
  assertSignedIn,
  getClanAccess,
} from "@/server/session";

async function rememberClan(clanId: string) {
  (await cookies()).set(ACTIVE_CLAN_COOKIE, clanId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function switchClan(clanId: string) {
  const result = await run(async () => {
    const current = await assertSignedIn();
    const clans = await getClanAccess(current.id);
    if (!clans.some((c) => c.id === clanId)) throw new UserError("You're not in that clan.");
    await rememberClan(clanId);
    return null;
  });
  if (!result.ok) return result;
  redirect("/home");
}

function slugify(name: string) {
  return (
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "clan"
  );
}

async function uniqueSlug(name: string, exceptId?: string) {
  const base = slugify(name);
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? base : `${base}-${i + 1}`;
    const [taken] = await db
      .select({ id: clan.id })
      .from(clan)
      .where(exceptId ? and(eq(clan.slug, candidate), ne(clan.id, exceptId)) : eq(clan.slug, candidate));
    if (!taken) return candidate;
  }
  return `${base}-${Date.now()}`;
}

const clanInput = z.object({
  name: z.string().trim().min(2, "Give the clan a name.").max(60),
  track: zOptionalText(80),
  description: zOptionalText(600),
});

export async function createClan(input: z.input<typeof clanInput>) {
  return run(async () => {
    const admin = await assertAdmin();
    const data = clanInput.parse(input);
    const [created] = await db
      .insert(clan)
      .values({ ...data, slug: await uniqueSlug(data.name), createdById: admin.id })
      .returning({ id: clan.id });
    await rememberClan(created.id);
    return created;
  }, "Clan created");
}

export async function updateClan(input: z.input<typeof clanInput> & { clanId: string }) {
  return run(async () => {
    const clanId = zId.parse(input.clanId);
    // Admins can edit any clan, archived ones included.
    const current = await assertSignedIn();
    if (current.role === "admin") await assertAdmin();
    else await assertClanRole(clanId, ["mentor"]);
    const data = clanInput.parse(input);
    await db
      .update(clan)
      .set({ ...data, slug: await uniqueSlug(data.name, clanId) })
      .where(eq(clan.id, clanId));
    return null;
  }, "Clan details saved");
}

export async function setClanArchived(input: { clanId: string; archived: boolean }) {
  return run(
    async () => {
      await assertAdmin();
      const clanId = zId.parse(input.clanId);
      await db
        .update(clan)
        .set({ archivedAt: input.archived ? new Date() : null })
        .where(input.archived ? and(eq(clan.id, clanId), isNull(clan.archivedAt)) : eq(clan.id, clanId));
      return null;
    },
    input.archived ? "Clan archived" : "Clan restored",
  );
}
