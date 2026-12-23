"use server";

import { and, eq, inArray, notInArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { activity, assignment, membership, progressLog, task, TASK_KINDS } from "@/db/schema";
import { run, UserError, zId, zOptionalText, zOptionalUrl } from "@/server/action-utils";
import { findByRef } from "@/data/roadmaps";
import { getRoadmaps } from "@/server/queries/roadmaps";
import { dayRange, roadmapStepFields } from "@/server/roadmap-schema";
import { addDays, today } from "@/lib/dates";
import { notifyEach } from "@/server/notify";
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
  estimateMinDays: z.number().int().min(1).max(365).nullable().optional(),
  estimateMaxDays: z.number().int().min(1).max(365).nullable().optional(),
  points: z.number().int().min(0, "Points can't be negative.").max(1000),
  audience: z.enum(["clan", "selected"]),
  menteeIds: z.array(zId).default([]),
});

export type TaskInput = z.input<typeof taskInput>;

/** Normalises the estimate fields: hours or null, and an ordered day range. */
function withDays<T extends { estimateHours?: number | null; estimateMinDays?: number | null; estimateMaxDays?: number | null }>(data: T) {
  const { minDays, maxDays } = dayRange(data.estimateMinDays, data.estimateMaxDays);
  return { ...data, estimateHours: data.estimateHours ?? null, estimateMinDays: minDays, estimateMaxDays: maxDays };
}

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

/**
 * Gives each task to every mentee who doesn't have it yet, tells them, and returns the ids of
 * tasks that reached someone new. `except` leaves out mentees who have the same work already.
 */
async function assignAndNotify(tasks: { id: string; title: string; except?: Set<string> }[], menteeIds: string[]) {
  if (menteeIds.length === 0 || tasks.length === 0) return new Set<string>();
  const rows = tasks.flatMap((t) => menteeIds.filter((id) => !t.except?.has(id)).map((menteeId) => ({ taskId: t.id, menteeId })));
  if (rows.length === 0) return new Set<string>();
  const created = await db
    .insert(assignment)
    .values(rows)
    .onConflictDoNothing()
    .returning({ id: assignment.id, taskId: assignment.taskId, menteeId: assignment.menteeId });

  const titles = new Map(tasks.map((t) => [t.id, t.title]));
  const byMentee = new Map<string, typeof created>();
  for (const a of created) byMentee.set(a.menteeId, [...(byMentee.get(a.menteeId) ?? []), a]);
  // One notification per mentee, however many tasks they were just given.
  await notifyEach(
    [...byMentee].map(([userId, given]) =>
      given.length === 1
        ? { userId, title: `New task: ${titles.get(given[0].taskId)}`, href: `/assignments/${given[0].id}` }
        : {
            userId,
            title: `${given.length} new tasks`,
            body: given.map((a) => titles.get(a.taskId)).join(", ").slice(0, 140),
            href: "/tasks",
          },
    ),
  );
  return new Set(created.map((a) => a.taskId));
}

export async function createTask(input: TaskInput & { clanId: string }) {
  return run(async () => {
    const clanId = zId.parse(input.clanId);
    const { user } = await assertClanRole(clanId, ["mentor"]);
    const { menteeIds, ...data } = taskInput.parse(input);
    const targets = await targetMentees(clanId, data.audience, menteeIds);

    const [created] = await db
      .insert(task)
      .values({ ...withDays(data), clanId, createdById: user.id })
      .returning({ id: task.id });
    await assignAndNotify([{ id: created.id, title: data.title }], targets);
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
      .set(withDays(data))
      .where(eq(task.id, existing.id));

    // New people get the task. People taken off it lose it only if they never started.
    await assignAndNotify([{ id: existing.id, title: data.title }], targets);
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
  }, "Task deleted", { stay: false });
}

const roadmapInput = z.object({
  clanId: zId,
  /** "roadmap/item" pairs, e.g. "frontend/html-css". */
  refs: z.array(z.string().min(3).max(130)).min(1, "Pick at least one task from a roadmap.").max(60),
  /** Steps the mentor reworded for this assignment only. The roadmap itself stays as it is. */
  overrides: z.record(z.string().min(3).max(130), roadmapStepFields).default({}),
  dueDate: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Pick a valid due date."),
  points: z.number().int().min(0).max(1000).default(10),
  /**
   * "spaced": each task is due after the one before, using the lower end of its estimate.
   * "same": every task gets dueDate. "none": no due dates.
   */
  schedule: z.enum(["spaced", "same", "none"]).default("same"),
  audience: z.enum(["clan", "selected"]),
  menteeIds: z.array(zId).default([]),
});

/**
 * Assigns tasks straight from a roadmap. Each picked item becomes a task with
 * its brief, deliverable and links already filled in.
 */
export async function assignFromRoadmap(input: z.input<typeof roadmapInput>) {
  return run(async () => {
    const data = roadmapInput.parse(input);
    const { user } = await assertClanRole(data.clanId, ["mentor"]);
    const roadmaps = await getRoadmaps();
    const found = [...new Set(data.refs)].map((ref) => findByRef(roadmaps, ref));
    if (found.some((p) => !p)) throw new UserError("One of those roadmap items no longer exists. Reload the page and try again.");
    // Assign in roadmap order, so spaced due dates follow the order of the roadmap.
    const order = (p: (typeof found)[number]) =>
      roadmaps.findIndex((r) => r.id === p!.roadmap.id) * 1000 + p!.roadmap.items.findIndex((i) => i.id === p!.item.id);
    const picked = found.sort((a, b) => order(a) - order(b));
    let cursor = today();
    const targets = await targetMentees(data.clanId, data.audience, data.menteeIds);

    // Skip items this audience already has from the roadmap, so a double click never makes duplicates.
    const existing = await db
      .select({ id: task.id, ref: task.roadmapItem, audience: task.audience })
      .from(task)
      .where(and(eq(task.clanId, data.clanId), inArray(task.roadmapItem, data.refs)));
    const alreadyClan = new Set(existing.filter((e) => e.audience === "clan").map((e) => e.ref));
    // For "only some mentees", reuse the earlier task from the same roadmap item instead of making a twin.
    const selectedByRef = new Map(existing.filter((e) => e.audience === "selected").map((t) => [t.ref, t.id]));

    const reused: { id: string; title: string }[] = [];
    const fresh: (typeof task.$inferInsert)[] = [];
    const startedAt = Date.now();
    for (const p of picked) {
      const { roadmap } = p!;
      const ref = `${roadmap.id}/${p!.item.id}`;
      const edited = data.overrides[ref];
      const item = edited
        ? { ...edited, pace: edited.pace ?? undefined, brief: edited.brief ?? undefined, deliverable: edited.deliverable ?? undefined }
        : p!.item;
      if (data.audience === "clan" && alreadyClan.has(ref)) continue;
      if (data.audience === "selected") {
        // Whole-clan copies already reach every mentee; selected copies get the new people added.
        if (alreadyClan.has(ref)) continue;
        // A reworded step gets its own task, so the earlier wording isn't overwritten.
        const earlier = edited ? undefined : selectedByRef.get(ref);
        if (earlier) {
          reused.push({ id: earlier, title: item.title });
          continue;
        }
      }
      const brief = [item.pace ? `Pace: ${item.pace.replace(/\.$/, "")}.` : null, item.brief].filter(Boolean).join("\n\n") || null;
      const days = dayRange(item.minDays, item.maxDays);
      let dueDate = data.schedule === "same" ? data.dueDate : null;
      if (data.schedule === "spaced" && days.minDays) {
        cursor = addDays(cursor, days.minDays);
        dueDate = cursor;
      }
      fresh.push({
        clanId: data.clanId,
        title: item.title,
        kind: item.kind,
        brief,
        deliverable: item.deliverable ?? null,
        resources: item.links,
        roadmapItem: ref,
        dueDate,
        estimateMinDays: days.minDays,
        estimateMaxDays: days.maxDays,
        videoHours: item.videoHours ?? null,
        points: data.points,
        audience: data.audience,
        createdById: user.id,
        // Saved together, but still listed in roadmap order.
        createdAt: new Date(startedAt + fresh.length),
      });
    }
    const inserted = fresh.length ? await db.insert(task).values(fresh).returning({ id: task.id, title: task.title, ref: task.roadmapItem }) : [];
    // A mentee who was given a step on their own doesn't get it again when the whole clan does.
    const held = new Map<string | null, Set<string>>();
    if (data.audience === "clan" && selectedByRef.size) {
      const rows = await db
        .select({ ref: task.roadmapItem, menteeId: assignment.menteeId })
        .from(assignment)
        .innerJoin(task, eq(task.id, assignment.taskId))
        .where(inArray(assignment.taskId, [...selectedByRef.values()]));
      for (const r of rows) held.set(r.ref, (held.get(r.ref) ?? new Set()).add(r.menteeId));
    }
    const reached = await assignAndNotify([...inserted.map((t) => ({ ...t, except: held.get(t.ref) })), ...reused], targets);
    const created = inserted.length + reused.filter((t) => reached.has(t.id)).length;
    if (created === 0) throw new UserError("Everyone you picked already has those tasks.");
    return { created, skipped: picked.length - created };
  }, "Tasks assigned");
}
