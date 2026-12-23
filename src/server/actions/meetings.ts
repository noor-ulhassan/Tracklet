"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { attendance, ATTENDANCE_STATUSES, meeting, membership } from "@/db/schema";
import { formatMeetingTime, zonedToDate } from "@/lib/dates";
import { run, UserError, zId, zOptionalText } from "@/server/action-utils";
import { notify } from "@/server/notify";
import { assertClanRole } from "@/server/session";

const meetingInput = z.object({
  title: z.string().trim().min(2, "Give the session a title.").max(120),
  /** Wall-clock time in the clan's timezone: "2026-12-19T20:00". */
  startsAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Pick a date and time."),
  durationMinutes: z.number().int().min(10).max(600),
  location: zOptionalText(300),
  agenda: zOptionalText(4000),
});

export type MeetingInput = z.input<typeof meetingInput>;

async function loadMeeting(meetingId: string) {
  const [row] = await db.select().from(meeting).where(eq(meeting.id, zId.parse(meetingId)));
  if (!row) throw new UserError("That session was deleted.");
  return row;
}

export async function createMeeting(input: MeetingInput & { clanId: string }) {
  return run(async () => {
    const clanId = zId.parse(input.clanId);
    const { user } = await assertClanRole(clanId, ["mentor"]);
    const data = meetingInput.parse(input);
    const startsAt = zonedToDate(data.startsAt);
    const [created] = await db
      .insert(meeting)
      .values({ ...data, startsAt, clanId, createdById: user.id })
      .returning({ id: meeting.id });

    const members = await db
      .select({ id: membership.userId })
      .from(membership)
      .where(eq(membership.clanId, clanId));
    await notify(
      members.map((m) => m.id).filter((id) => id !== user.id),
      { title: `Session scheduled: ${data.title}`, body: formatMeetingTime(startsAt), href: `/attendance` },
    );
    return created;
  }, "Session scheduled");
}

export async function updateMeeting(input: MeetingInput & { meetingId: string }) {
  return run(async () => {
    const existing = await loadMeeting(input.meetingId);
    await assertClanRole(existing.clanId, ["mentor"]);
    const data = meetingInput.parse(input);
    await db
      .update(meeting)
      .set({ ...data, startsAt: zonedToDate(data.startsAt) })
      .where(eq(meeting.id, existing.id));
    return null;
  }, "Session updated");
}

export async function deleteMeeting(meetingId: string) {
  return run(async () => {
    const existing = await loadMeeting(meetingId);
    await assertClanRole(existing.clanId, ["mentor"]);
    await db.delete(meeting).where(eq(meeting.id, existing.id));
    return null;
  }, "Session deleted");
}

const markInput = z.object({
  meetingId: zId,
  entries: z
    .array(
      z.object({
        userId: zId,
        status: z.enum(ATTENDANCE_STATUSES).nullable(),
        note: zOptionalText(300),
      }),
    )
    .max(500),
});

/** Saves the register. A null status clears that person's mark. */
export async function markAttendance(input: z.input<typeof markInput>) {
  return run(async () => {
    const data = markInput.parse(input);
    const existing = await loadMeeting(data.meetingId);
    const { user } = await assertClanRole(existing.clanId, ["mentor"]);

    const ids = data.entries.map((e) => e.userId);
    const members = ids.length
      ? await db
          .select({ id: membership.userId })
          .from(membership)
          .where(and(eq(membership.clanId, existing.clanId), inArray(membership.userId, ids)))
      : [];
    const allowed = new Set(members.map((m) => m.id));
    const now = new Date();

    const entries = data.entries.filter((e) => allowed.has(e.userId));
    const marked = entries.flatMap((e) =>
      e.status ? [{ meetingId: existing.id, userId: e.userId, status: e.status, note: e.note, markedById: user.id, markedAt: now }] : [],
    );
    const cleared = entries.filter((e) => !e.status).map((e) => e.userId);
    await Promise.all([
      marked.length
        ? db
            .insert(attendance)
            .values(marked)
            .onConflictDoUpdate({
              target: [attendance.meetingId, attendance.userId],
              set: {
                status: sql`excluded.status`,
                note: sql`excluded.note`,
                markedById: sql`excluded.marked_by_id`,
                markedAt: sql`excluded.marked_at`,
              },
            })
        : null,
      cleared.length
        ? db.delete(attendance).where(and(eq(attendance.meetingId, existing.id), inArray(attendance.userId, cleared)))
        : null,
    ]);
    return null;
  }, "Attendance saved");
}
