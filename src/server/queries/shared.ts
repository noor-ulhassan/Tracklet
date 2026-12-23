import "server-only";
import { cache } from "react";
import { and, asc, desc, eq, gte, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  activity,
  announcement,
  assignment,
  attendance,
  meeting,
  membership,
  notification,
  progressLog,
  task,
  user,
} from "@/db/schema";

export async function getAnnouncements(clanId: string, limit = 20) {
  return db
    .select({
      id: announcement.id,
      title: announcement.title,
      body: announcement.body,
      pinned: announcement.pinned,
      createdAt: announcement.createdAt,
      clanId: announcement.clanId,
      authorId: announcement.authorId,
      authorName: user.name,
      authorImage: user.image,
    })
    .from(announcement)
    .leftJoin(user, eq(user.id, announcement.authorId))
    .where(or(eq(announcement.clanId, clanId), isNull(announcement.clanId)))
    .orderBy(desc(announcement.pinned), desc(announcement.createdAt))
    .limit(limit);
}
export type AnnouncementRow = Awaited<ReturnType<typeof getAnnouncements>>[number];

export async function getUpcomingMeetings(clanId: string, limit = 5) {
  // Sessions that started up to 3 hours ago still count, so a live one shows.
  const from = new Date(Date.now() - 3 * 60 * 60 * 1000);
  return db
    .select()
    .from(meeting)
    .where(and(eq(meeting.clanId, clanId), gte(meeting.startsAt, from)))
    .orderBy(asc(meeting.startsAt))
    .limit(limit);
}

async function getNotificationsUncached(userId: string, limit = 30) {
  return db
    .select()
    .from(notification)
    .where(eq(notification.userId, userId))
    .orderBy(desc(notification.createdAt))
    .limit(limit);
}

/** Everything needed to show one assignment: task, mentee, daily log, timeline. */
export async function getAssignmentDetail(assignmentId: string) {
  const [[row], logs, timeline] = await Promise.all([
    db
      .select({
        assignment,
        task,
        mentee: { id: user.id, name: user.name, email: user.email, image: user.image, github: user.github },
      })
      .from(assignment)
      .innerJoin(task, eq(task.id, assignment.taskId))
      .innerJoin(user, eq(user.id, assignment.menteeId))
      .where(eq(assignment.id, assignmentId)),
    db.select().from(progressLog).where(eq(progressLog.assignmentId, assignmentId)).orderBy(desc(progressLog.day)),
    db
      .select({
        id: activity.id,
        kind: activity.kind,
        body: activity.body,
        createdAt: activity.createdAt,
        authorId: activity.authorId,
        authorName: user.name,
        authorImage: user.image,
      })
      .from(activity)
      .leftJoin(user, eq(user.id, activity.authorId))
      .where(eq(activity.assignmentId, assignmentId))
      .orderBy(asc(activity.createdAt)),
  ]);
  if (!row) return null;
  return { ...row, logs, timeline };
}
export type AssignmentDetail = NonNullable<Awaited<ReturnType<typeof getAssignmentDetail>>>;

/** Attendance marks for one person in one clan, newest session first. */
export async function getAttendanceHistory(clanId: string, userId: string) {
  return db
    .select({
      meetingId: meeting.id,
      title: meeting.title,
      startsAt: meeting.startsAt,
      durationMinutes: meeting.durationMinutes,
      status: attendance.status,
      note: attendance.note,
    })
    .from(meeting)
    .leftJoin(attendance, and(eq(attendance.meetingId, meeting.id), eq(attendance.userId, userId)))
    .leftJoin(membership, and(eq(membership.clanId, meeting.clanId), eq(membership.userId, userId)))
    .where(
      and(
        eq(meeting.clanId, clanId),
        lt(meeting.startsAt, new Date()),
        // Sessions from before they joined don't count against them, unless a mentor marked them anyway.
        or(gte(meeting.startsAt, membership.joinedAt), sql`${attendance.status} is not null`),
      ),
    )
    .orderBy(desc(meeting.startsAt));
}

/** Sessions that start between two moments, earliest first. */
export async function getMeetingsBetween(clanId: string, from: Date, to: Date) {
  return db
    .select()
    .from(meeting)
    .where(and(eq(meeting.clanId, clanId), gte(meeting.startsAt, from), lt(meeting.startsAt, to)))
    .orderBy(asc(meeting.startsAt));
}

/** How many days each assignment has a progress entry for. */
export async function getLogCounts(assignmentIds: string[]) {
  if (assignmentIds.length === 0) return new Map<string, number>();
  const rows = await db
    .select({ id: progressLog.assignmentId, n: sql<number>`count(*)`.mapWith(Number) })
    .from(progressLog)
    .where(inArray(progressLog.assignmentId, assignmentIds))
    .groupBy(progressLog.assignmentId);
  return new Map(rows.map((r) => [r.id, r.n]));
}

/** The mentor's most recent "ask for changes" message on an assignment, if any. */
export async function getLatestFeedback(assignmentId: string) {
  const [row] = await db
    .select({ body: activity.body, createdAt: activity.createdAt, authorName: user.name })
    .from(activity)
    .leftJoin(user, eq(user.id, activity.authorId))
    .where(and(eq(activity.assignmentId, assignmentId), eq(activity.kind, "changes_requested")))
    .orderBy(desc(activity.createdAt))
    .limit(1);
  return row ?? null;
}

/** Deduped per request, so the layout and the page share one query. */
export const getNotifications = cache(getNotificationsUncached);
