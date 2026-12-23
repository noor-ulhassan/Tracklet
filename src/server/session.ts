import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, asc, eq, exists, isNotNull, isNull, or } from "drizzle-orm";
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

/**
 * Every clan someone can open, with the role they hold in it: the ones they belong to first,
 * then, for workspace admins, all the others. Archived clans are left out.
 */
export const getClanAccess = cache(async (userId: string): Promise<ClanAccess[]> => {
  const rows = await db
    .select({ id: clan.id, name: clan.name, slug: clan.slug, track: clan.track, role: membership.role })
    .from(clan)
    .leftJoin(membership, and(eq(membership.clanId, clan.id), eq(membership.userId, userId)))
    .where(
      and(
        isNull(clan.archivedAt),
        or(
          isNotNull(membership.id),
          exists(db.select({ id: user.id }).from(user).where(and(eq(user.id, userId), eq(user.role, "admin")))),
        ),
      ),
    )
    .orderBy(asc(clan.name));
  const access = rows.map((c) => ({ ...c, role: c.role ?? ("mentor" as const), viaAdmin: c.role === null }));
  return [...access.filter((c) => !c.viaAdmin), ...access.filter((c) => c.viaAdmin)];
});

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
  // The user row and their clans don't depend on each other, so fetch them together.
  const [current, clans, cookieStore] = await Promise.all([getCurrentUser(), getClanAccess(id), cookies()]);
  if (!current) redirect("/login");
  const isAdmin = current.role === "admin";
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
  const id = await getSessionUserId();
  const [current, clans] = await Promise.all([assertSignedIn(), id ? getClanAccess(id) : []]);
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
