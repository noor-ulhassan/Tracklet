"use server";

import { and, count, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { membership, user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { appUrl } from "@/lib/app-url";
import { newToken } from "@/lib/id";
import { run, UserError, zId, zOptionalText } from "@/server/action-utils";
import { assertAdmin, assertClanRole, assertSignedIn } from "@/server/session";

const handle = (max: number) =>
  zOptionalText(max).transform((v) => (v ? v.replace(/^@/, "") : v));

const profileInput = z.object({
  name: z.string().trim().min(2, "Add your name.").max(80),
  headline: zOptionalText(120),
  github: handle(80),
  linkedin: zOptionalText(200),
  phone: zOptionalText(30),
  city: zOptionalText(60),
});

export async function updateProfile(input: z.input<typeof profileInput>) {
  return run(async () => {
    const current = await assertSignedIn();
    const data = profileInput.parse(input);
    await db.update(user).set(data).where(eq(user.id, current.id));
    return null;
  }, "Profile saved");
}

export async function setWorkspaceRole(input: { userId: string; role: "admin" | "member" }) {
  return run(async () => {
    await assertAdmin();
    const userId = zId.parse(input.userId);
    const role = z.enum(["admin", "member"]).parse(input.role);
    if (role === "member") {
      const [{ value: otherAdmins }] = await db
        .select({ value: count() })
        .from(user)
        .where(and(eq(user.role, "admin"), ne(user.id, userId)));
      if (otherAdmins === 0) throw new UserError("Keep at least one admin in the workspace.");
    }
    await db.update(user).set({ role }).where(eq(user.id, userId));
    return null;
  }, input.role === "admin" ? "Made admin" : "Admin access removed");
}

/**
 * Makes a one-hour password reset link. Without an email provider this is how
 * someone who forgot their password gets back in: a mentor shares the link.
 */
export async function createResetLink(input: { userId: string; clanId?: string }) {
  return run(async () => {
    const actor = await assertSignedIn();
    const userId = zId.parse(input.userId);
    if (actor.role !== "admin") {
      if (!input.clanId) throw new UserError("Only admins can reset passwords outside a clan.");
      await assertClanRole(input.clanId, ["mentor"]);
      const [member] = await db
        .select({ role: membership.role })
        .from(membership)
        .where(and(eq(membership.clanId, input.clanId), eq(membership.userId, userId)));
      if (!member || member.role !== "mentee") throw new UserError("You can reset passwords for mentees in your clan.");
      // A mentee here may be a mentor or admin somewhere else. Resetting that account would hand over more than this clan.
      const [target] = await db.select({ role: user.role }).from(user).where(eq(user.id, userId));
      const [elsewhere] = await db
        .select({ id: membership.id })
        .from(membership)
        .where(and(eq(membership.userId, userId), eq(membership.role, "mentor")))
        .limit(1);
      if (target?.role === "admin" || elsewhere) {
        throw new UserError("This person is a mentor or admin elsewhere, so only a workspace admin can reset their password.");
      }
    }
    const ctx = await auth.$context;
    const token = newToken();
    await ctx.internalAdapter.createVerificationValue({
      value: userId,
      identifier: `reset-password:${token}`,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    return { link: await appUrl(`/reset-password?token=${token}`) };
  }, "Reset link created");
}
