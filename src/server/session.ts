import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { clan, membership, user, type Clan, type ClanRole, type User } from "@/db/schema";
import { auth } from "@/lib/auth";

export const ACTIVE_CLAN_COOKIE = "tracklet_clan";

const getSessionUserId = cache(async (): Promise<string | null> => {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user.id ?? null;
});

export const getCurrentUser = cache(async (): Promise<User | null> => {
  const id = await getSessionUserId();
  if (!id) return null;
  const [row] = await db.select().from(user).where(eq(user.id, id));
  return row ?? null;
});

export async function requireUser(): Promise<User> {
  const current = await getCurrentUser();
  if (!current) redirect("/login");
  return current;
}

export type ClanAccess = Pick<Clan, "id" | "name" | "slug" | "track"> & {
  role: ClanRole;
  /** True when the role comes from workspace admin rights, not a membership. */
  viaAdmin: boolean;
};

const ownedClans = cache(async (userId: string) =>
  db
    .select({ id: clan.id, name: clan.name, slug: clan.slug, track: clan.track, role: membership.role })
    .from(membership)
    .innerJoin(clan, eq(clan.id, membership.clanId))
    .where(and(eq(membership.userId, userId), isNull(clan.archivedAt)))
    .orderBy(asc(clan.name)),
);

/** Every clan the user can open, with the role they hold in it. */
export const getClanAccess = cache(async (userId: string, isAdmin: boolean): Promise<ClanAccess[]> => {
  const owned = await ownedClans(userId);
  return withAdminClans(owned, isAdmin);
});

async function withAdminClans(owned: Awaited<ReturnType<typeof ownedClans>>, isAdmin: boolean): Promise<ClanAccess[]> {
  const result: ClanAccess[] = owned.map((c) => ({ ...c, viaAdmin: false }));
  if (isAdmin) {
    const all = await db
      .select({ id: clan.id, name: clan.name, slug: clan.slug, track: clan.track })
      .from(clan)
      .where(isNull(clan.archivedAt))
      .orderBy(asc(clan.name));
    for (const c of all) {
      if (!result.some((r) => r.id === c.id)) result.push({ ...c, role: "mentor", viaAdmin: true });
    }
  }
  return result;
}

export type Viewer = {
  user: User;
  isAdmin: boolean;
  clans: ClanAccess[];
  /** The clan the sidebar is switched to, or null if the user has none yet. */
  clan: ClanAccess | null;
};

export const getViewer = cache(async (): Promise<Viewer> => {
  const id = await getSessionUserId();
  if (!id) redirect("/login");
  // The user row and their memberships don't depend on each other, so fetch them together.
  const [current, owned, cookieStore] = await Promise.all([getCurrentUser(), ownedClans(id), cookies()]);
  if (!current) redirect("/login");
  const isAdmin = current.role === "admin";
  const clans = await withAdminClans(owned, isAdmin);
  const wanted = cookieStore.get(ACTIVE_CLAN_COOKIE)?.value;
  const active = clans.find((c) => c.id === wanted) ?? clans[0] ?? null;
  return { user: current, isAdmin, clans, clan: active };
});

/** For pages: the active clan, or a redirect to the "no clan yet" screen. */
export async function requireClan() {
  const viewer = await getViewer();
  if (!viewer.clan) redirect("/welcome");
  return { ...viewer, clan: viewer.clan };
}

/** For mentor-only pages. Mentees land back on their home. */
export async function requireMentorPage() {
  const viewer = await requireClan();
  if (viewer.clan.role !== "mentor") redirect("/home");
  return viewer;
}

export async function requireAdminPage() {
  const viewer = await getViewer();
  if (!viewer.isAdmin) redirect("/home");
  return viewer;
}

/* --------------------------------------------- checks used by actions -- */

export class ForbiddenError extends Error {
  constructor(message = "You don't have access to that.") {
    super(message);
  }
}

export async function assertSignedIn(): Promise<User> {
  const current = await getCurrentUser();
  if (!current) throw new ForbiddenError("Your session ended. Sign in again.");
  return current;
}

/** Resolves the caller's role in a clan, or throws. Admins count as mentors. */
export async function assertClanRole(clanId: string, allowed: ClanRole[] = ["mentor", "mentee"]) {
  const current = await assertSignedIn();
  const clans = await getClanAccess(current.id, current.role === "admin");
  const access = clans.find((c) => c.id === clanId);
  if (!access || !allowed.includes(access.role)) {
    throw new ForbiddenError(
      allowed.length === 1 && allowed[0] === "mentor"
        ? "Only mentors of this clan can do that."
        : "You're not a member of this clan.",
    );
  }
  return { user: current, role: access.role };
}

export async function assertAdmin(): Promise<User> {
  const current = await assertSignedIn();
  if (current.role !== "admin") throw new ForbiddenError("Only workspace admins can do that.");
  return current;
}
