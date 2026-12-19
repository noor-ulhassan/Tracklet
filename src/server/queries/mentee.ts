import "server-only";
import { cache } from "react";
import { and, asc, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { activity, assignment, attendance, meeting, progressLog, task } from "@/db/schema";
import { addDays, dayKey, today } from "@/lib/dates";
import { attendanceRate, bucketOf, isOverdue, type Bucket } from "@/server/queries/stats";

/** A mentee's assignments in one clan, open work first, soonest due first. */
async function getMenteeWorkUncached(clanId: string, userId: string) {
  const rows = await db
    .select({
      id: assignment.id,
      status: assignment.status,
      startedAt: assignment.startedAt,
      submittedAt: assignment.submittedAt,
      completedAt: assignment.completedAt,
      pointsAwarded: assignment.pointsAwarded,
      updatedAt: assignment.updatedAt,
      taskId: task.id,
      title: task.title,
      roadmapItem: task.roadmapItem,
      kind: task.kind,
      dueDate: task.dueDate,
      points: task.points,
      estimateHours: task.estimateHours,
      estimateMinDays: task.estimateMinDays,
      estimateMaxDays: task.estimateMaxDays,
      videoHours: task.videoHours,
    })
    .from(assignment)
    .innerJoin(task, eq(task.id, assignment.taskId))
    .where(and(eq(task.clanId, clanId), eq(assignment.menteeId, userId)))
    .orderBy(asc(task.dueDate), asc(task.createdAt));

  const now = today();
  const order: Record<Bucket, number> = { again: 0, todo: 1, waiting: 2, done: 3 };
  return rows
    .map((r) => ({ ...r, bucket: bucketOf(r.status), overdue: isOverdue(r, now) }))
    .sort((a, b) => {
      if (a.bucket !== b.bucket) return order[a.bucket] - order[b.bucket];
      if (a.bucket === "done") return (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0);
      // Open work: dated before undated, then soonest first.
      if (!a.dueDate) return b.dueDate ? 1 : 0;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    });
}
export type MenteeWorkItem = Awaited<ReturnType<typeof getMenteeWork>>[number];

export function summarize(work: MenteeWorkItem[]) {
  const counts: Record<Bucket, number> = { todo: 0, waiting: 0, again: 0, done: 0 };
  let overdue = 0;
  let points = 0;
  for (const w of work) {
    counts[w.bucket]++;
    if (w.overdue) overdue++;
    points += w.pointsAwarded ?? 0;
  }
  const open = work.filter((w) => w.bucket === "todo" || w.bucket === "again");
  // "Next up": anything sent back first, then whatever is due soonest.
  const nextUp = open.find((w) => w.bucket === "again") ?? open[0] ?? null;
  return { counts, overdue, points, total: work.length, nextUp };
}

export async function getMenteeAttendanceRate(clanId: string, userId: string) {
  const rows = await db
    .select({ status: attendance.status })
    .from(attendance)
    .innerJoin(meeting, eq(meeting.id, attendance.meetingId))
    .where(and(eq(meeting.clanId, clanId), eq(attendance.userId, userId)));
  return attendanceRate(rows.map((r) => r.status));
}

/**
 * Days with any activity in the last `weeks` weeks: logged progress,
 * submissions, comments. Feeds the activity grid on the progress page.
 */
export async function getActivityDays(clanId: string, userId: string, weeks = 16) {
  const since = addDays(today(), -weeks * 7);
  const sinceDate = new Date(`${since}T00:00:00Z`);
  const [logs, events] = await Promise.all([
    db
      .select({ day: progressLog.day, minutes: progressLog.minutes })
      .from(progressLog)
      .innerJoin(assignment, eq(assignment.id, progressLog.assignmentId))
      .innerJoin(task, eq(task.id, assignment.taskId))
      .where(and(eq(task.clanId, clanId), eq(assignment.menteeId, userId), gte(progressLog.day, since))),
    db
      .select({ createdAt: activity.createdAt })
      .from(activity)
      .innerJoin(assignment, eq(assignment.id, activity.assignmentId))
      .innerJoin(task, eq(task.id, assignment.taskId))
      .where(
        and(
          eq(task.clanId, clanId),
          eq(activity.authorId, userId),
          gte(activity.createdAt, sinceDate),
        ),
      ),
  ]);
  const days = new Map<string, number>();
  for (const l of logs) days.set(l.day, (days.get(l.day) ?? 0) + 1);
  for (const e of events) {
    const k = dayKey(e.createdAt);
    days.set(k, (days.get(k) ?? 0) + 1);
  }
  return { since, days };
}

/** Consecutive days, ending today or yesterday, with at least one progress entry. */
export function streakFrom(days: Map<string, number>) {
  let cursor = today();
  if (!days.has(cursor)) cursor = addDays(cursor, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Deduped per request, so the layout and the page share one query. */
export const getMenteeWork = cache(getMenteeWorkUncached);
