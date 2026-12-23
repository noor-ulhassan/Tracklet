import "server-only";
import { and, eq, gte, inArray, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { assignment, clan, invite, membership, task, user, type ClanRole } from "@/db/schema";
import { today } from "@/lib/dates";
import { notify } from "@/server/notify";

/** True when a mentor has added this email and it hasn't joined yet. */
export async function hasPendingInvite(email: string) {
  const [row] = await db
    .select({ id: invite.id })
    .from(invite)
    .where(and(eq(invite.email, email.toLowerCase()), isNull(invite.acceptedAt)))
    .limit(1);
  return Boolean(row);
}

/** Gives a mentee every clan-wide task that is still open, so their queue matches everyone else's. */
export async function assignOpenClanTasks(clanId: string, userId: string) {
  const open = await db
    .select({ id: task.id })
    .from(task)
    .where(
      and(
        eq(task.clanId, clanId),
        eq(task.audience, "clan"),
        or(isNull(task.dueDate), gte(task.dueDate, today())),
      ),
    );
  if (open.length > 0) {
    await db
      .insert(assignment)
      .values(open.map((t) => ({ taskId: t.id, menteeId: userId })))
      .onConflictDoNothing();
  }
}

/**
 * Adds a user to a clan. Mentees also pick up every clan-wide task that is
 * still open, so someone joining in week three has the same queue as everyone.
 */
export async function joinClan(clanId: string, userId: string, role: ClanRole) {
  const [existing] = await db
    .select()
    .from(membership)
    .where(and(eq(membership.clanId, clanId), eq(membership.userId, userId)));
  if (existing) return { created: false as const, membership: existing };

  const [created] = await db.insert(membership).values({ clanId, userId, role }).returning();

  if (role === "mentee") await assignOpenClanTasks(clanId, userId);

  const [[joiner], [joinedClan], mentors] = await Promise.all([
    db.select({ name: user.name }).from(user).where(eq(user.id, userId)),
    db.select({ name: clan.name }).from(clan).where(eq(clan.id, clanId)),
    db
      .select({ userId: membership.userId })
      .from(membership)
      .where(and(eq(membership.clanId, clanId), eq(membership.role, "mentor"))),
  ]);
  await notify(
    mentors.map((m) => m.userId).filter((id) => id !== userId),
    {
      title: `${joiner?.name ?? "Someone"} joined ${joinedClan?.name ?? "your clan"}`,
      body: role === "mentor" ? "Added as a mentor." : "They have the clan's open tasks.",
      href: `/people/${userId}`,
    },
  );

  return { created: true as const, membership: created };
}

/** Turns every open invite for this email into a clan membership. */
export async function acceptPendingInvites(userId: string, email: string) {
  const pending = await db
    .select()
    .from(invite)
    .where(and(eq(invite.email, email.toLowerCase()), isNull(invite.acceptedAt)));
  for (const inv of pending) {
    await joinClan(inv.clanId, userId, inv.role);
  }
  if (pending.length > 0) {
    await db
      .update(invite)
      .set({ acceptedAt: new Date() })
      .where(inArray(invite.id, pending.map((p) => p.id)));
  }
  return pending.length;
}
