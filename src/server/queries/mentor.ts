import "server-only";
import { cache } from "react";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, max, or, sql } from "drizzle-orm";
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
  const [everyone, work, marks, lastLog, lastAct] = await Promise.all([
    getClanMembers(clanId),
    db
      .select({ menteeId: assignment.menteeId, status: assignment.status, dueDate: task.dueDate, points: assignment.pointsAwarded })
      .from(assignment)
      .innerJoin(task, eq(task.id, assignment.taskId))
      .where(eq(task.clanId, clanId)),
    db
      .select({ userId: attendance.userId, status: attendance.status })
      .from(attendance)
      .innerJoin(meeting, eq(meeting.id, attendance.meetingId))
      .where(eq(meeting.clanId, clanId)),
    db
      .select({ menteeId: assignment.menteeId, at: max(progressLog.updatedAt) })
      .from(progressLog)
      .innerJoin(assignment, eq(assignment.id, progressLog.assignmentId))
      .innerJoin(task, eq(task.id, assignment.taskId))
      .where(eq(task.clanId, clanId))
      .groupBy(assignment.menteeId),
    db
      .select({ menteeId: activity.authorId, at: max(activity.createdAt) })
      .from(activity)
      .innerJoin(assignment, eq(assignment.id, activity.assignmentId))
      .innerJoin(task, eq(task.id, assignment.taskId))
      .where(eq(task.clanId, clanId))
      .groupBy(activity.authorId),
  ]);

  const members = everyone.filter((m) => m.role === "mentee");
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
  const [[person], notes, recentLogs] = await Promise.all([
    db
      .select({ user, membership })
      .from(membership)
      .innerJoin(user, eq(user.id, membership.userId))
      .where(and(eq(membership.clanId, clanId), eq(membership.userId, menteeId))),
    db
      .select({ id: menteeNote.id, body: menteeNote.body, createdAt: menteeNote.createdAt, authorId: menteeNote.authorId, authorName: user.name })
      .from(menteeNote)
      .leftJoin(user, eq(user.id, menteeNote.authorId))
      .where(and(eq(menteeNote.clanId, clanId), eq(menteeNote.menteeId, menteeId)))
      .orderBy(desc(menteeNote.createdAt)),
    db
      .select({ id: progressLog.id, day: progressLog.day, note: progressLog.note, minutes: progressLog.minutes, taskTitle: task.title, assignmentId: assignment.id })
      .from(progressLog)
      .innerJoin(assignment, eq(assignment.id, progressLog.assignmentId))
      .innerJoin(task, eq(task.id, assignment.taskId))
      .where(and(eq(task.clanId, clanId), eq(assignment.menteeId, menteeId)))
      .orderBy(desc(progressLog.day))
      .limit(20),
  ]);
  if (!person) return null;

  return { user: person.user, membership: person.membership, notes, recentLogs };
}

/* ------------------------------------------------------------- tasks -- */

/** Every task in the clan with how its mentees are doing on it. */
export async function getTaskBoard(clanId: string) {
  const [tasks, rows] = await Promise.all([
    // Only what lists show; briefs and links stay behind until a task is opened.
    db
      .select({
        id: task.id,
        title: task.title,
        kind: task.kind,
        dueDate: task.dueDate,
        audience: task.audience,
        points: task.points,
        roadmapItem: task.roadmapItem,
        createdAt: task.createdAt,
      })
      .from(task)
      .where(eq(task.clanId, clanId))
      .orderBy(sql`${task.dueDate} desc nulls last`, desc(task.createdAt)),
    db
      .select({ taskId: assignment.taskId, status: assignment.status })
      .from(assignment)
      .innerJoin(task, eq(task.id, assignment.taskId))
      .where(eq(task.clanId, clanId)),
  ]);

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

/** Which roadmap steps are already out: to the whole clan, and to which mentees. */
export async function getRoadmapUse(clanId: string) {
  const rows = await db
    .select({ ref: task.roadmapItem, audience: task.audience, menteeId: assignment.menteeId })
    .from(task)
    .leftJoin(assignment, eq(assignment.taskId, task.id))
    .where(and(eq(task.clanId, clanId), isNotNull(task.roadmapItem)));
  const given: Record<string, string[]> = {};
  const assigned = new Set<string>();
  for (const r of rows) {
    const ref = r.ref as string;
    if (r.audience === "clan") assigned.add(ref);
    if (r.menteeId) (given[ref] ??= []).push(r.menteeId);
  }
  return { given, assigned: [...assigned] };
}

/** A task and each mentee's assignment on it, for the task overview page. */
export async function getTaskOverview(taskId: string) {
  const [[row], assignments] = await Promise.all([
    db.select().from(task).where(eq(task.id, taskId)),
    db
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
    .orderBy(asc(user.name)),
  ]);
  if (!row) return null;
  return { task: row, assignments };
}

/** How many submissions are waiting, for the badge in the sidebar. */
export async function countWaiting(clanId: string) {
  const [row] = await db
    .select({ n: sql<number>`count(*)`.mapWith(Number) })
    .from(assignment)
    .innerJoin(task, eq(task.id, assignment.taskId))
    .where(and(eq(task.clanId, clanId), eq(assignment.status, "submitted")));
  return row?.n ?? 0;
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
  const onBoard = and(
    eq(task.clanId, clanId),
    or(
      inArray(assignment.status, ["submitted", "changes_requested"]),
      and(eq(assignment.status, "done"), gte(assignment.reviewedAt, since)),
    ),
  );
  const [rows, logs] = await Promise.all([
    db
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
    .where(onBoard)
    .orderBy(asc(assignment.submittedAt)),
    db
      .select({ assignmentId: progressLog.assignmentId, day: progressLog.day, note: progressLog.note, minutes: progressLog.minutes })
      .from(progressLog)
      .innerJoin(assignment, eq(assignment.id, progressLog.assignmentId))
      .innerJoin(task, eq(task.id, assignment.taskId))
      .where(onBoard)
      .orderBy(desc(progressLog.day)),
  ]);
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
  const [meetings, marks] = await Promise.all([
    db.select().from(meeting).where(eq(meeting.clanId, clanId)).orderBy(desc(meeting.startsAt)),
    db
      .select({ meetingId: attendance.meetingId, status: attendance.status })
      .from(attendance)
      .innerJoin(meeting, eq(meeting.id, attendance.meetingId))
      .where(eq(meeting.clanId, clanId)),
  ]);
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
  const [[row], people] = await Promise.all([
    db.select().from(meeting).where(eq(meeting.id, meetingId)),
    db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      image: user.image,
      role: membership.role,
      status: attendance.status,
      note: attendance.note,
    })
    .from(meeting)
    .innerJoin(membership, eq(membership.clanId, meeting.clanId))
    .innerJoin(user, eq(user.id, membership.userId))
    .leftJoin(attendance, and(eq(attendance.meetingId, meeting.id), eq(attendance.userId, user.id)))
    .where(and(eq(meeting.id, meetingId), eq(membership.role, "mentee")))
    .orderBy(asc(user.name)),
  ]);
  if (!row) return null;
  return { meeting: row, people };
}

/* -------------------------------------------------------------- admin -- */

export async function getWorkspaceClans() {
  const [clans, counts] = await Promise.all([
    db.select().from(clan).orderBy(sql`${clan.archivedAt} asc nulls first`, asc(clan.name)),
    db
      .select({ clanId: membership.clanId, role: membership.role, n: sql<number>`count(*)`.mapWith(Number) })
      .from(membership)
      .groupBy(membership.clanId, membership.role),
  ]);
  return clans.map((c) => ({
    ...c,
    mentors: counts.find((x) => x.clanId === c.id && x.role === "mentor")?.n ?? 0,
    mentees: counts.find((x) => x.clanId === c.id && x.role === "mentee")?.n ?? 0,
  }));
}

export async function getWorkspaceUsers() {
  const [users, links] = await Promise.all([
    db
      .select({ id: user.id, name: user.name, email: user.email, image: user.image, role: user.role, createdAt: user.createdAt })
      .from(user)
      .orderBy(asc(user.name)),
    db
      .select({ userId: membership.userId, role: membership.role, clanName: clan.name })
      .from(membership)
      .innerJoin(clan, eq(clan.id, membership.clanId)),
  ]);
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
