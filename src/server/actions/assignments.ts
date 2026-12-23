"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { activity, assignment, membership, progressLog, task } from "@/db/schema";
import { today } from "@/lib/dates";
import { run, UserError, zDay, zId, zOptionalText, zOptionalUrl } from "@/server/action-utils";
import { notify } from "@/server/notify";
import { assertClanRole, assertSignedIn, ForbiddenError } from "@/server/session";

async function load(assignmentId: string) {
  const [row] = await db
    .select({ a: assignment, task: { id: task.id, title: task.title, clanId: task.clanId, points: task.points, kind: task.kind } })
    .from(assignment)
    .innerJoin(task, eq(task.id, assignment.taskId))
    .where(eq(assignment.id, zId.parse(assignmentId)));
  if (!row) throw new UserError("That task isn't assigned anymore.");
  return row;
}

/** The mentee who owns the assignment. */
async function asOwner(assignmentId: string) {
  const current = await assertSignedIn();
  const row = await load(assignmentId);
  if (row.a.menteeId !== current.id) throw new ForbiddenError("This task belongs to someone else.");
  return { ...row, user: current };
}

async function clanMentorIds(clanId: string) {
  const rows = await db
    .select({ id: membership.userId })
    .from(membership)
    .where(and(eq(membership.clanId, clanId), eq(membership.role, "mentor")));
  return rows.map((r) => r.id);
}

export async function startAssignment(assignmentId: string) {
  return run(async () => {
    const { a, user } = await asOwner(assignmentId);
    if (a.status !== "todo") return null;
    await db
      .update(assignment)
      .set({ status: "in_progress", startedAt: new Date() })
      .where(eq(assignment.id, a.id));
    await db.insert(activity).values({ assignmentId: a.id, authorId: user.id, kind: "started" });
    return null;
  }, "Task started");
}

const logInput = z.object({
  assignmentId: zId,
  day: zDay,
  note: z.string().trim().min(2, "Write a line about what you did.").max(2000),
  minutes: z.number().int().min(0).max(24 * 60).nullable().optional(),
});

/** One note per day per task; logging again on the same day replaces it. */
export async function logProgress(input: z.input<typeof logInput>) {
  return run(async () => {
    const data = logInput.parse(input);
    if (data.day > today()) throw new UserError("You can't log a day that hasn't happened yet.");
    const { a, user } = await asOwner(data.assignmentId);
    if (a.status === "done") throw new UserError("This task is already complete.");

    await db
      .insert(progressLog)
      .values({ assignmentId: a.id, day: data.day, note: data.note, minutes: data.minutes ?? null })
      .onConflictDoUpdate({
        target: [progressLog.assignmentId, progressLog.day],
        set: { note: data.note, minutes: data.minutes ?? null, updatedAt: new Date() },
      });
    if (a.status === "todo") {
      await db
        .update(assignment)
        .set({ status: "in_progress", startedAt: new Date() })
        .where(eq(assignment.id, a.id));
      await db.insert(activity).values({ assignmentId: a.id, authorId: user.id, kind: "started" });
    }
    return null;
  }, "Progress saved");
}

export async function deleteProgressLog(logId: string) {
  return run(async () => {
    const [log] = await db.select().from(progressLog).where(eq(progressLog.id, zId.parse(logId)));
    if (!log) return null;
    await asOwner(log.assignmentId);
    await db.delete(progressLog).where(eq(progressLog.id, log.id));
    return null;
  }, "Entry removed");
}

const submitInput = z.object({
  assignmentId: zId,
  url: zOptionalUrl,
  note: zOptionalText(4000),
});

export async function submitAssignment(input: z.input<typeof submitInput>) {
  return run(async () => {
    const data = submitInput.parse(input);
    const { a, task: t, user } = await asOwner(data.assignmentId);
    if (a.status === "done") throw new UserError("This task is already complete.");
    if (a.status === "submitted") throw new UserError("You've already sent this. Your mentor will get back to you.");
    if ((t.kind === "assignment" || t.kind === "project") && !data.url) {
      throw new UserError("Add a link to your work, like a GitHub repo or a deployed page.");
    }
    if (!data.url && !data.note) throw new UserError("Add a link or a short note about what you did.");

    const now = new Date();
    await db
      .update(assignment)
      .set({
        status: "submitted",
        submittedAt: now,
        startedAt: a.startedAt ?? now,
        submissionUrl: data.url,
        submissionNote: data.note,
      })
      .where(eq(assignment.id, a.id));
    await db.insert(activity).values({
      assignmentId: a.id,
      authorId: user.id,
      kind: "submitted",
      body: [data.note, data.url].filter(Boolean).join("\n\n") || null,
    });
    await notify(await clanMentorIds(t.clanId), {
      title: `${user.name} sent ${t.title} for review`,
      href: `/assignments/${a.id}`,
    });
    return null;
  }, "Sent to your mentor");
}

const commentInput = z.object({
  assignmentId: zId,
  body: z.string().trim().min(1, "Write something first.").max(4000),
});

export async function addComment(input: z.input<typeof commentInput>) {
  return run(async () => {
    const data = commentInput.parse(input);
    const current = await assertSignedIn();
    const { a, task: t } = await load(data.assignmentId);
    const isOwner = a.menteeId === current.id;
    if (!isOwner) await assertClanRole(t.clanId, ["mentor"]);

    await db.insert(activity).values({ assignmentId: a.id, authorId: current.id, kind: "comment", body: data.body });
    const recipients = isOwner ? await clanMentorIds(t.clanId) : [a.menteeId];
    await notify(
      recipients.filter((id) => id !== current.id),
      { title: `${current.name} commented on ${t.title}`, body: data.body.slice(0, 140), href: `/assignments/${a.id}` },
    );
    return null;
  }, "Comment posted");
}

const reviewInput = z.object({
  assignmentId: zId,
  decision: z.enum(["approve", "changes"]),
  feedback: zOptionalText(4000),
  points: z.number().int().min(0).max(1000).nullable().optional(),
});

/** Mentor decision: mark the work complete, or send it back with notes. */
export async function reviewAssignment(input: z.input<typeof reviewInput>) {
  return run(
    async () => {
      const data = reviewInput.parse(input);
      const { a, task: t } = await load(data.assignmentId);
      const { user: mentor } = await assertClanRole(t.clanId, ["mentor"]);
      if (a.status === "done") throw new UserError("This work was already marked complete.");
      // A mentor can complete work that was never sent in, like a video they talked through.
      // Sending back only makes sense for something they received.
      if (data.decision === "changes" && a.status !== "submitted") {
        throw new UserError(
          a.status === "changes_requested"
            ? "This work was already sent back. It will come back to you when they send it again."
            : "They haven't sent this in yet.",
        );
      }
      if (data.decision === "changes" && !data.feedback) {
        throw new UserError("Tell them what to change so they know where to start.");
      }
      const now = new Date();
      const approved = data.decision === "approve";
      const saved = await db
        .update(assignment)
        .set({
          status: approved ? "done" : "changes_requested",
          completedAt: approved ? now : null,
          pointsAwarded: approved ? (data.points ?? t.points) : null,
          reviewedById: mentor.id,
          reviewedAt: now,
        })
        // Only if nothing changed meanwhile, so a double click or a second mentor can't award points twice.
        .where(and(eq(assignment.id, a.id), eq(assignment.status, a.status)))
        .returning({ id: assignment.id });
      if (saved.length === 0) throw new UserError("Someone else just updated this work. Reload the page to see it.");
      await db.insert(activity).values({
        assignmentId: a.id,
        authorId: mentor.id,
        kind: approved ? "approved" : "changes_requested",
        body: data.feedback,
      });
      await notify([a.menteeId], {
        title: approved ? `${t.title} is complete` : `${t.title} needs another look`,
        body: data.feedback?.slice(0, 140) ?? (approved ? `You earned ${data.points ?? t.points} points.` : null),
        href: `/assignments/${a.id}`,
      });
      return null;
    },
    input.decision === "approve" ? "Marked complete" : "Sent back with your notes",
  );
}

/** Undo a completed review, for when it was approved by mistake. */
export async function reopenAssignment(assignmentId: string) {
  return run(async () => {
    const { a, task: t } = await load(assignmentId);
    const { user: mentor } = await assertClanRole(t.clanId, ["mentor"]);
    if (a.status !== "done") throw new UserError("Only completed work can be reopened.");
    await db
      .update(assignment)
      .set({
        status: a.submittedAt ? "submitted" : "in_progress",
        completedAt: null,
        pointsAwarded: null,
        reviewedAt: null,
        reviewedById: null,
      })
      .where(eq(assignment.id, a.id));
    await notify([a.menteeId], {
      title: `${t.title} was reopened`,
      body: a.submittedAt ? `${mentor.name} is taking another look at it.` : `${mentor.name} put it back on your list.`,
      href: `/assignments/${a.id}`,
    });
    return null;
  }, "Reopened");
}

