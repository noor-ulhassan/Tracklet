"use server";

import { cookies } from "next/headers";
import { and, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assignment, clan, CLAN_ROLES, invite, membership, task, user } from "@/db/schema";
import { appUrl } from "@/lib/app-url";
import { APP_NAME } from "@/lib/brand";
import { sendEmail } from "@/lib/email";
import { newToken } from "@/lib/id";
import { run, UserError, zId } from "@/server/action-utils";
import { assignOpenClanTasks, joinClan } from "@/server/membership";
import { ACTIVE_CLAN_COOKIE, assertClanRole, assertSignedIn } from "@/server/session";

const emailSchema = z.string().email();

export type InviteOutcome = {
  added: string[];
  invited: { email: string; link: string; emailed: boolean }[];
  alreadyIn: string[];
  invalid: string[];
};

/**
 * Adds people by email. Anyone with an account joins straight away; everyone
 * else gets an invite that turns into a membership when they sign up.
 */
export async function inviteToClan(input: { clanId: string; emails: string; role: (typeof CLAN_ROLES)[number] }) {
  return run(async (): Promise<InviteOutcome> => {
    const clanId = zId.parse(input.clanId);
    const role = z.enum(CLAN_ROLES).parse(input.role);
    const { user: inviter } = await assertClanRole(clanId, ["mentor"]);

    const raw = input.emails
      .split(/[\s,;]+/)
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    const emails = [...new Set(raw)];
    if (emails.length === 0) throw new UserError("Add at least one email address.");
    if (emails.length > 100) throw new UserError("Add up to 100 emails at a time.");

    const valid = emails.filter((e) => emailSchema.safeParse(e).success);
    const [[target], accounts, earlier] = await Promise.all([
      db.select({ name: clan.name }).from(clan).where(eq(clan.id, clanId)),
      valid.length ? db.select({ id: user.id, email: user.email }).from(user).where(inArray(user.email, valid)) : [],
      valid.length
        ? db.select({ email: invite.email, token: invite.token }).from(invite).where(and(eq(invite.clanId, clanId), inArray(invite.email, valid)))
        : [],
    ]);
    const accountOf = new Map(accounts.map((a) => [a.email, a.id]));
    const tokenOf = new Map(earlier.map((i) => [i.email, i.token]));
    const outcome: InviteOutcome = { added: [], invited: [], alreadyIn: [], invalid: emails.filter((e) => !valid.includes(e)) };

    // One at a time: joining also hands out tasks and tells the mentors.
    for (const email of valid) {
      const id = accountOf.get(email);
      if (!id) continue;
      const { created } = await joinClan(clanId, id, role);
      (created ? outcome.added : outcome.alreadyIn).push(email);
    }

    const newcomers = valid.filter((e) => !accountOf.has(e)).map((email) => ({ email, token: tokenOf.get(email) ?? newToken() }));
    if (newcomers.length) {
      await db
        .insert(invite)
        .values(newcomers.map((n) => ({ ...n, clanId, role, invitedById: inviter.id })))
        .onConflictDoUpdate({
          target: [invite.clanId, invite.email],
          set: { role, acceptedAt: null, invitedById: inviter.id },
        });
      const base = await appUrl("/invite/");
      outcome.invited = await Promise.all(
        newcomers.map(async ({ email, token }) => {
          const link = `${base}${token}`;
          const { sent } = await sendEmail({
            to: email,
            subject: `${inviter.name} added you to ${target?.name ?? "a clan"} on ${APP_NAME}`,
            text: `Assalam o Alaikum,\n\n${inviter.name} added you to ${target?.name} as a ${role}.\n\nCreate your account with this email address to see your tasks and sessions:\n${link}\n`,
          }).catch(() => ({ sent: false }));
          return { email, link, emailed: sent };
        }),
      );
    }
    return outcome;
  });
}

export async function revokeInvite(inviteId: string) {
  return run(async () => {
    const [row] = await db.select().from(invite).where(eq(invite.id, zId.parse(inviteId)));
    if (!row) throw new UserError("That invite was already removed.");
    await assertClanRole(row.clanId, ["mentor"]);
    await db.delete(invite).where(eq(invite.id, row.id));
    return null;
  }, "Invite removed");
}

/** Stops a change that would leave the clan without a mentor. */
async function assertOtherMentor(clanId: string, membershipId: string) {
  const [other] = await db
    .select({ id: membership.id })
    .from(membership)
    .where(and(eq(membership.clanId, clanId), eq(membership.role, "mentor"), ne(membership.id, membershipId)))
    .limit(1);
  if (!other) throw new UserError("Every clan needs at least one mentor. Make someone else a mentor first.");
}

/** Removes someone from a clan, along with their task history in it. */
export async function removeMember(membershipId: string) {
  return run(async () => {
    const [row] = await db.select().from(membership).where(eq(membership.id, zId.parse(membershipId)));
    if (!row) throw new UserError("They're no longer in this clan.");
    const { user: actor } = await assertClanRole(row.clanId, ["mentor"]);
    if (row.userId === actor.id) throw new UserError("Ask another mentor or an admin to remove you.");
    if (row.role === "mentor") await assertOtherMentor(row.clanId, row.id);

    const clanTasks = db.select({ id: task.id }).from(task).where(eq(task.clanId, row.clanId));
    await db
      .delete(assignment)
      .where(and(eq(assignment.menteeId, row.userId), inArray(assignment.taskId, clanTasks)));
    await db.delete(membership).where(eq(membership.id, row.id));
    return null;
  }, "Removed from clan");
}

export async function changeMemberRole(input: { membershipId: string; role: (typeof CLAN_ROLES)[number] }) {
  return run(async () => {
    const role = z.enum(CLAN_ROLES).parse(input.role);
    const [row] = await db.select().from(membership).where(eq(membership.id, zId.parse(input.membershipId)));
    if (!row) throw new UserError("They're no longer in this clan.");
    const { user: actor } = await assertClanRole(row.clanId, ["mentor"]);
    if (row.userId === actor.id && role === "mentee") {
      throw new UserError("Ask another mentor to change your own role.");
    }
    if (row.role === "mentor" && role === "mentee") {
      await assertOtherMentor(row.clanId, row.id);
    }
    await db.update(membership).set({ role }).where(eq(membership.id, row.id));
    if (role === "mentee" && row.role !== "mentee") await assignOpenClanTasks(row.clanId, row.userId);
    return null;
  }, "Role updated");
}

/** Used from an invite link by someone who is already signed in. */
export async function acceptInvite(token: string) {
  return run(async () => {
    const current = await assertSignedIn();
    const [row] = await db.select().from(invite).where(eq(invite.token, z.string().min(10).parse(token)));
    if (!row) throw new UserError("This invite link is no longer valid. Ask your mentor for a new one.");
    // An invite belongs to the email a mentor added. Forwarding the link doesn't let anyone else in.
    if (row.email !== current.email.toLowerCase()) {
      throw new UserError(`This invite is for ${row.email}. Sign in with that email to join.`);
    }
    if (row.acceptedAt) throw new UserError("This invite was already used. Ask your mentor to add you again.");
    await joinClan(row.clanId, current.id, row.role);
    await db.update(invite).set({ acceptedAt: new Date() }).where(eq(invite.id, row.id));
    (await cookies()).set(ACTIVE_CLAN_COOKIE, row.clanId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
    return { clanId: row.clanId };
  }, "You're in");
}
