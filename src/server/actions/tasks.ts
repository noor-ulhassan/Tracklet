"use server";

import { and, eq, inArray, notInArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { activity, assignment, membership, progressLog, task, TASK_KINDS } from "@/db/schema";
import { run, UserError, zId, zOptionalText, zOptionalUrl } from "@/server/action-utils";
import { notify } from "@/server/notify";
import { assertClanRole } from "@/server/session";

const taskInput = z.object({
  title: z.string().trim().min(2, "Give the task a title.").max(140),
  kind: z.enum(TASK_KINDS),
  brief: zOptionalText(8000),
  deliverable: zOptionalText(600),
  resourceUrl: zOptionalUrl,
  dueDate: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Pick a valid due date."),
  estimateHours: z.number().min(0).max(500).nullable().optional(),
  points: z.number().int().min(0, "Points can't be negative.").max(1000),
  audience: z.enum(["clan", "selected"]),
  menteeIds: z.array(zId).default([]),
});

export type TaskInput = z.input<typeof taskInput>;

async function clanMenteeIds(clanId: string) {
  const rows = await db
    .select({ userId: membership.userId })
    .from(membership)
    .where(and(eq(membership.clanId, clanId), eq(membership.role, "mentee")));
  return rows.map((r) => r.userId);
}

async function targetMentees(clanId: string, audience: "clan" | "selected", picked: string[]) {
  const all = await clanMenteeIds(clanId);
  if (audience === "clan") return all;
  const chosen = all.filter((id) => picked.includes(id));
  if (chosen.length === 0) throw new UserError("Pick at least one mentee, or assign it to the whole clan.");
  return chosen;
}

async function assignAndNotify(taskId: string, title: string, menteeIds: string[]) {
  if (menteeIds.length === 0) return;
  const created = await db
    .insert(assignment)
    .values(menteeIds.map((menteeId) => ({ taskId, menteeId })))
    .onConflictDoNothing()
    .returning({ id: assignment.id, menteeId: assignment.menteeId });
  for (const a of created) {
    await notify([a.menteeId], { title: `New task: ${title}`, href: `/assignments/${a.id}` });
  }
}

export async function createTask(input: TaskInput & { clanId: string }) {
  return run(async () => {
    const clanId = zId.parse(input.clanId);
    const { user } = await assertClanRole(clanId, ["mentor"]);
    const { menteeIds, ...data } = taskInput.parse(input);
    const targets = await targetMentees(clanId, data.audience, menteeIds);

    const [created] = await db
      .insert(task)
      .values({ ...data, estimateHours: data.estimateHours ?? null, clanId, createdById: user.id })
      .returning({ id: task.id });
    await assignAndNotify(created.id, data.title, targets);
    return { id: created.id, assigned: targets.length };
  }, "Task assigned");
}

export async function updateTask(input: TaskInput & { taskId: string }) {
  return run(async () => {
    const [existing] = await db.select().from(task).where(eq(task.id, zId.parse(input.taskId)));
    if (!existing) throw new UserError("That task was deleted.");
    await assertClanRole(existing.clanId, ["mentor"]);
    const { menteeIds, ...data } = taskInput.parse(input);
    const targets = await targetMentees(existing.clanId, data.audience, menteeIds);

    await db
      .update(task)
      .set({ ...data, estimateHours: data.estimateHours ?? null })
      .where(eq(task.id, existing.id));

    // New people get the task. People taken off it lose it only if they never started.
    await assignAndNotify(existing.id, data.title, targets);
    const untouched = await db
      .select({ id: assignment.id })
      .from(assignment)
      .where(
        and(
          eq(assignment.taskId, existing.id),
          eq(assignment.status, "todo"),
          targets.length ? notInArray(assignment.menteeId, targets) : undefined,
        ),
      );
    if (untouched.length) {
      const ids = untouched.map((a) => a.id);
      const [logged, talked] = await Promise.all([
        db
          .selectDistinct({ id: progressLog.assignmentId })
          .from(progressLog)
          .where(inArray(progressLog.assignmentId, ids)),
        db
          .selectDistinct({ id: activity.assignmentId })
          .from(activity)
          .where(inArray(activity.assignmentId, ids)),
      ]);
      const keep = new Set([...logged, ...talked].map((r) => r.id));
      const drop = ids.filter((id) => !keep.has(id));
      if (drop.length) await db.delete(assignment).where(inArray(assignment.id, drop));
    }
    return { id: existing.id };
  }, "Task updated");
}

export async function deleteTask(taskId: string) {
  return run(async () => {
    const [existing] = await db.select().from(task).where(eq(task.id, zId.parse(taskId)));
    if (!existing) throw new UserError("That task was already deleted.");
    await assertClanRole(existing.clanId, ["mentor"]);
    await db.delete(task).where(eq(task.id, existing.id));
    return null;
  }, "Task deleted");
}
