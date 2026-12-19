import "server-only";
import { cache } from "react";
import { and, asc, desc, eq, inArray, isNull, max, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  activity,
  assignment,
  attendance,
  clan,
  invite,
  meeting,
  membership,
  menteeNote,
  progressLog,
  task,
  user,
} from "@/db/schema";
import { today } from "@/lib/dates";
import { attendanceRate, bucketOf, isOverdue, type Bucket } from "@/server/queries/stats";

/* ------------------------------------------------------------ people -- */

async function getClanMembersUncached(clanId: string) {
  return db
    .select({
      membershipId: membership.id,
      role: membership.role,
      joinedAt: membership.joinedAt,
      id: user.id,
      name: user.name,
      email: user.email,
      image: user.image,
      headline: user.headline,
      github: user.github,
    })
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .where(eq(membership.clanId, clanId))
    .orderBy(asc(user.name));
}
export type ClanMember = Awaited<ReturnType<typeof getClanMembers>>[number];

/** Mentees with the numbers a mentor scans for: open, overdue, waiting, points, attendance. */
async function getMenteeRosterUncached(clanId: string) {
  const members = (await getClanMembers(clanId)).filter((m) => m.role === "mentee");
  if (members.length === 0) return [];
  const ids = members.map((m) => m.id);

  const [work, marks, lastLog, lastAct] = await Promise.all([
    db
      .select({ menteeId: assignment.menteeId, status: assignment.status, dueDate: task.dueDate, points: assignment.pointsAwarded })
      .from(assignment)
      .innerJoin(task, eq(task.id, assignment.taskId))
      .where(and(eq(task.clanId, clanId), inArray(assignment.menteeId, ids))),
    db
      .select({ userId: attendance.userId, status: attendance.status })
      .from(attendance)
      .innerJoin(meeting, eq(meeting.id, attendance.meetingId))
      .where(and(eq(meeting.clanId, clanId), inArray(attendance.userId, ids))),
    db
      .select({ menteeId: assignment.menteeId, at: max(progressLog.updatedAt) })
      .from(progressLog)
      .innerJoin(assignment, eq(assignment.id, progressLog.assignmentId))
      .innerJoin(task, eq(task.id, assignment.taskId))
      .where(and(eq(task.clanId, clanId), inArray(assignment.menteeId, ids)))
      .groupBy(assignment.menteeId),
    db
      .select({ menteeId: activity.authorId, at: max(activity.createdAt) })
      .from(activity)
      .innerJoin(assignment, eq(assignment.id, activity.assignmentId))
      .innerJoin(task, eq(task.id, assignment.taskId))
      .where(and(eq(task.clanId, clanId), inArray(activity.authorId, ids)))
      .groupBy(activity.authorId),
  ]);

  const now = today();
  return members.map((m) => {
    const mine = work.filter((w) => w.menteeId === m.id);
    const counts: Record<Bucket, number> = { todo: 0, waiting: 0, again: 0, done: 0 };
    let overdue = 0;
    let points = 0;
    for (const w of mine) {
      counts[bucketOf(w.status)]++;
      if (isOverdue(w, now)) overdue++;
      points += w.points ?? 0;
    }
    const seen = [lastLog.find((l) => l.menteeId === m.id)?.at, lastAct.find((l) => l.menteeId === m.id)?.at]
      .filter((d): d is Date => Boolean(d))
      .map((d) => new Date(d));
    return {
      ...m,
      counts,
      total: mine.length,
      overdue,
      points,
      attendance: attendanceRate(marks.filter((a) => a.userId === m.id).map((a) => a.status)),
      lastActiveAt: seen.length ? new Date(Math.max(...seen.map((d) => d.getTime()))) : null,
    };
  });
}
export type RosterRow = Awaited<ReturnType<typeof getMenteeRoster>>[number];

/** Clan-wide attendance: every mark for current mentees, pooled. Used on the overview and the attendance page. */
export async function getClanAttendanceRate(clanId: string) {
  const rows = await db
    .select({ status: attendance.status })
    .from(attendance)
    .innerJoin(meeting, eq(meeting.id, attendance.meetingId))
    .innerJoin(membership, and(eq(membership.clanId, meeting.clanId), eq(membership.userId, attendance.userId)))
    .where(and(eq(meeting.clanId, clanId), eq(membership.role, "mentee")));
  return attendanceRate(rows.map((r) => r.status));
}

export async function getPendingInvites(clanId: string) {
  return db
    .select({ id: invite.id, email: invite.email, role: invite.role, token: invite.token, createdAt: invite.createdAt })
    .from(invite)
    .where(and(eq(invite.clanId, clanId), isNull(invite.acceptedAt)))
    .orderBy(desc(invite.createdAt));
}

/** One mentee's full record inside a clan. Returns null if they aren't in it. */
export async function getMenteeRecord(clanId: string, menteeId: string) {
  const [person] = await db
    .select({ user, membership })
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .where(and(eq(membership.clanId, clanId), eq(membership.userId, menteeId)));
  if (!person) return null;

  const notes = await db
    .select({ id: menteeNote.id, body: menteeNote.body, createdAt: menteeNote.createdAt, authorId: menteeNote.authorId, authorName: user.name })
    .from(menteeNote)
    .leftJoin(user, eq(user.id, menteeNote.authorId))
    .where(and(eq(menteeNote.clanId, clanId), eq(menteeNote.menteeId, menteeId)))
    .orderBy(desc(menteeNote.createdAt));

  const recentLogs = await db
    .select({ id: progressLog.id, day: progressLog.day, note: progressLog.note, minutes: progressLog.minutes, taskTitle: task.title, assignmentId: assignment.id })
    .from(progressLog)
    .innerJoin(assignment, eq(assignment.id, progressLog.assignmentId))
    .innerJoin(task, eq(task.id, assignment.taskId))
    .where(and(eq(task.clanId, clanId), eq(assignment.menteeId, menteeId)))
    .orderBy(desc(progressLog.day))
    .limit(20);

  return { user: person.user, membership: person.membership, notes, recentLogs };
}

/* ------------------------------------------------------------- tasks -- */

/** Every task in the clan with how its mentees are doing on it. */
export async function getTaskBoard(clanId: string) {
  const tasks = await db
    .select()
    .from(task)
    .where(eq(task.clanId, clanId))
    .orderBy(sql`${task.dueDate} desc nulls last`, desc(task.createdAt));
  if (tasks.length === 0) return [];
  const rows = await db
    .select({ taskId: assignment.taskId, status: assignment.status })
    .from(assignment)
    .where(inArray(assignment.taskId, tasks.map((t) => t.id)));

  const now = today();
  return tasks.map((t) => {
    const mine = rows.filter((r) => r.taskId === t.id);
    const counts: Record<Bucket, number> = { todo: 0, waiting: 0, again: 0, done: 0 };
    let overdue = 0;
    for (const r of mine) {
      counts[bucketOf(r.status)]++;
      if (isOverdue({ status: r.status, dueDate: t.dueDate }, now)) overdue++;
    }
    return { ...t, counts, assigned: mine.length, overdue };
  });
}
export type TaskBoardRow = Awaited<ReturnType<typeof getTaskBoard>>[number];

/** A task and each mentee's assignment on it, for the task overview page. */
export async function getTaskOverview(taskId: string) {
  const [row] = await db.select().from(task).where(eq(task.id, taskId));
  if (!row) return null;
  const assignments = await db
    .select({
      id: assignment.id,
      status: assignment.status,
      submittedAt: assignment.submittedAt,
      completedAt: assignment.completedAt,
      pointsAwarded: assignment.pointsAwarded,
      submissionUrl: assignment.submissionUrl,
      menteeId: user.id,
      menteeName: user.name,
      menteeEmail: user.email,
      menteeImage: user.image,
      logDays: sql<number>`(select count(*) from ${progressLog} where ${progressLog.assignmentId} = ${assignment.id})`.mapWith(Number),
    })
    .from(assignment)
    .innerJoin(user, eq(user.id, assignment.menteeId))
    .where(eq(assignment.taskId, taskId))
    .orderBy(asc(user.name));
  return { task: row, assignments };
}

/** Submitted work waiting on a mentor, oldest first so nobody waits forever. */
async function getReviewQueueUncached(clanId: string) {
  return db
    .select({
      id: assignment.id,
      submittedAt: assignment.submittedAt,
      submissionUrl: assignment.submissionUrl,
      submissionNote: assignment.submissionNote,
      taskId: task.id,
      taskTitle: task.title,
      kind: task.kind,
      points: task.points,
      dueDate: task.dueDate,
      menteeId: user.id,
      menteeName: user.name,
      menteeImage: user.image,
    })
    .from(assignment)
    .innerJoin(task, eq(task.id, assignment.taskId))
    .innerJoin(user, eq(user.id, assignment.menteeId))
    .where(and(eq(task.clanId, clanId), eq(assignment.status, "submitted")))
    .orderBy(asc(assignment.submittedAt));
}
export type ReviewItem = Awaited<ReturnType<typeof getReviewQueue>>[number];

/**
 * Everything the review page needs in one go: work waiting on the mentor, work sent back and
 * waiting on the mentee, and what was reviewed in the last two weeks. Each item carries its last
 * few daily log entries so the mentor can judge the work without opening another page.
 */
export async function getReviewBoard(clanId: string) {
  const since = new Date(Date.now() - 14 * 86_400_000);
  const rows = await db
    .select({
      id: assignment.id,
      status: assignment.status,
      submittedAt: assignment.submittedAt,
      reviewedAt: assignment.reviewedAt,
      submissionUrl: assignment.submissionUrl,
      submissionNote: assignment.submissionNote,
      pointsAwarded: assignment.pointsAwarded,
      taskTitle: task.title,
      kind: task.kind,
      points: task.points,
      dueDate: task.dueDate,
      menteeId: user.id,
      menteeName: user.name,
      menteeImage: user.image,
    })
    .from(assignment)
    .innerJoin(task, eq(task.id, assignment.taskId))
    .innerJoin(user, eq(user.id, assignment.menteeId))
    .where(
      and(
        eq(task.clanId, clanId),
        sql`(${assignment.status} in ('submitted', 'changes_requested') or (${assignment.status} = 'done' and ${assignment.reviewedAt} >= ${since}))`,
      ),
    )
    .orderBy(asc(assignment.submittedAt));

  const ids = rows.map((r) => r.id);
  const logs = ids.length
    ? await db
        .select({ assignmentId: progressLog.assignmentId, day: progressLog.day, note: progressLog.note, minutes: progressLog.minutes })
        .from(progressLog)
        .where(inArray(progressLog.assignmentId, ids))
        .orderBy(desc(progressLog.day))
    : [];
  const byAssignment = new Map<string, typeof logs>();
  for (const l of logs) {
    const list = byAssignment.get(l.assignmentId) ?? [];
    list.push(l);
    byAssignment.set(l.assignmentId, list);
  }

  const items = rows.map((r) => {
    const all = byAssignment.get(r.id) ?? [];
    return {
      ...r,
      logCount: all.length,
      logMinutes: all.reduce((n, l) => n + (l.minutes ?? 0), 0),
      recentLogs: all.slice(0, 4).map((l) => ({ day: l.day, note: l.note, minutes: l.minutes })),
    };
  });
  return {
    waiting: items.filter((i) => i.status === "submitted"),
    sentBack: items.filter((i) => i.status === "changes_requested"),
    reviewed: items
      .filter((i) => i.status === "done")
      .sort((a, b) => (b.reviewedAt?.getTime() ?? 0) - (a.reviewedAt?.getTime() ?? 0)),
  };
}
export type ReviewBoardItem = Awaited<ReturnType<typeof getReviewBoard>>["waiting"][number];

/* -------------------------------------------------------- attendance -- */

/** Every session in the clan with a tally of its register. */
export async function getMeetingsWithTally(clanId: string) {
  const meetings = await db
    .select()
    .from(meeting)
    .where(eq(meeting.clanId, clanId))
    .orderBy(desc(meeting.startsAt));
  if (meetings.length === 0) return [];
  const marks = await db
    .select({ meetingId: attendance.meetingId, status: attendance.status })
    .from(attendance)
    .where(inArray(attendance.meetingId, meetings.map((m) => m.id)));
  return meetings.map((m) => {
    const mine = marks.filter((a) => a.meetingId === m.id);
    const tally = { present: 0, late: 0, excused: 0, absent: 0 };
    for (const a of mine) tally[a.status]++;
    return { ...m, tally, marked: mine.length };
  });
}
export type MeetingRow = Awaited<ReturnType<typeof getMeetingsWithTally>>[number];

/** One session plus every mentee and their mark, for taking the register. */
export async function getMeetingRegister(meetingId: string) {
  const [row] = await db.select().from(meeting).where(eq(meeting.id, meetingId));
  if (!row) return null;
  const people = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      image: user.image,
      role: membership.role,
      status: attendance.status,
      note: attendance.note,
    })
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .leftJoin(attendance, and(eq(attendance.meetingId, meetingId), eq(attendance.userId, user.id)))
    .where(and(eq(membership.clanId, row.clanId), eq(membership.role, "mentee")))
    .orderBy(asc(user.name));
  return { meeting: row, people };
}

/* -------------------------------------------------------------- admin -- */

export async function getWorkspaceClans() {
  const clans = await db.select().from(clan).orderBy(asc(clan.archivedAt), asc(clan.name));
  const counts = await db
    .select({ clanId: membership.clanId, role: membership.role, n: sql<number>`count(*)`.mapWith(Number) })
    .from(membership)
    .groupBy(membership.clanId, membership.role);
  return clans.map((c) => ({
    ...c,
    mentors: counts.find((x) => x.clanId === c.id && x.role === "mentor")?.n ?? 0,
    mentees: counts.find((x) => x.clanId === c.id && x.role === "mentee")?.n ?? 0,
  }));
}

export async function getWorkspaceUsers() {
  const users = await db
    .select({ id: user.id, name: user.name, email: user.email, image: user.image, role: user.role, createdAt: user.createdAt })
    .from(user)
    .orderBy(asc(user.name));
  const links = await db
    .select({ userId: membership.userId, role: membership.role, clanName: clan.name })
    .from(membership)
    .innerJoin(clan, eq(clan.id, membership.clanId));
  return users.map((u) => ({ ...u, clans: links.filter((l) => l.userId === u.id) }));
}

/* ---------------------------------------------------------- overview -- */

/** Latest events across the clan: starts, submissions, reviews, comments. */
export async function getRecentActivity(clanId: string, limit = 12) {
  const author = alias(user, "author");
  return db
    .select({
      id: activity.id,
      kind: activity.kind,
      body: activity.body,
      createdAt: activity.createdAt,
      assignmentId: assignment.id,
      taskTitle: task.title,
      authorName: author.name,
      authorImage: author.image,
      menteeName: user.name,
    })
    .from(activity)
    .innerJoin(assignment, eq(assignment.id, activity.assignmentId))
    .innerJoin(task, eq(task.id, assignment.taskId))
    .innerJoin(user, eq(user.id, assignment.menteeId))
    .leftJoin(author, eq(author.id, activity.authorId))
    .where(eq(task.clanId, clanId))
    .orderBy(desc(activity.createdAt))
    .limit(limit);
}

/** Deduped per request, so the layout and the page share one query. */
export const getClanMembers = cache(getClanMembersUncached);

/** Deduped per request, so the layout and the page share one query. */
export const getMenteeRoster = cache(getMenteeRosterUncached);

/** Deduped per request, so the layout and the page share one query. */
export const getReviewQueue = cache(getReviewQueueUncached);
