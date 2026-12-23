import { relations } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { newId } from "@/lib/id";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => newId());
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/* ---------------------------------------------------------------- auth -- */
// Shapes follow what Better Auth expects. Extra profile columns live on `user`.

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: text("role", { enum: ["admin", "member"] }).notNull().default("member"),
  headline: text("headline"),
  github: text("github"),
  linkedin: text("linkedin"),
  phone: text("phone"),
  city: text("city"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

/* --------------------------------------------------------------- clans -- */

export const clan = pgTable("clan", {
  id: id(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  track: text("track"),
  description: text("description"),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const CLAN_ROLES = ["mentor", "mentee"] as const;
export type ClanRole = (typeof CLAN_ROLES)[number];

export const membership = pgTable(
  "membership",
  {
    id: id(),
    clanId: text("clan_id")
      .notNull()
      .references(() => clan.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role", { enum: CLAN_ROLES }).notNull(),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("membership_clan_user_idx").on(t.clanId, t.userId),
    index("membership_user_idx").on(t.userId),
  ],
);

export const invite = pgTable(
  "invite",
  {
    id: id(),
    clanId: text("clan_id")
      .notNull()
      .references(() => clan.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: text("role", { enum: CLAN_ROLES }).notNull().default("mentee"),
    token: text("token").notNull().unique(),
    invitedById: text("invited_by_id").references(() => user.id, { onDelete: "set null" }),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("invite_clan_email_idx").on(t.clanId, t.email),
    index("invite_email_idx").on(t.email),
  ],
);

/* --------------------------------------------------------------- tasks -- */

export const TASK_KINDS = ["assignment", "reading", "video", "course", "project"] as const;
export type TaskKind = (typeof TASK_KINDS)[number];

export const task = pgTable(
  "task",
  {
    id: id(),
    clanId: text("clan_id")
      .notNull()
      .references(() => clan.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    kind: text("kind", { enum: TASK_KINDS }).notNull().default("assignment"),
    brief: text("brief"),
    deliverable: text("deliverable"),
    resourceUrl: text("resource_url"),
    // Extra links mentees see with the task: videos, docs, repos.
    resources: jsonb("resources").$type<{ label: string; url: string }[]>().notNull().default([]),
    // Set when the task came from a roadmap, e.g. "frontend/html-css".
    roadmapItem: text("roadmap_item"),
    dueDate: date("due_date", { mode: "string" }),
    estimateHours: real("estimate_hours"),
    // Expected time in days, as a range. Roadmap tasks copy it from the step.
    estimateMinDays: integer("estimate_min_days"),
    estimateMaxDays: integer("estimate_max_days"),
    // Total length of the videos linked to the task, measured from the resources.
    videoHours: real("video_hours"),
    points: integer("points").notNull().default(10),
    // "clan": every mentee, including ones who join later. "selected": only the picked mentees.
    audience: text("audience", { enum: ["clan", "selected"] }).notNull().default("clan"),
    createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("task_clan_idx").on(t.clanId), index("task_roadmap_item_idx").on(t.clanId, t.roadmapItem)],
);

export const ASSIGNMENT_STATUSES = [
  "todo",
  "in_progress",
  "submitted",
  "changes_requested",
  "done",
] as const;
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];

/** One row per mentee per task: where that mentee stands on it. */
export const assignment = pgTable(
  "assignment",
  {
    id: id(),
    taskId: text("task_id")
      .notNull()
      .references(() => task.id, { onDelete: "cascade" }),
    menteeId: text("mentee_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text("status", { enum: ASSIGNMENT_STATUSES }).notNull().default("todo"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    submissionUrl: text("submission_url"),
    submissionNote: text("submission_note"),
    pointsAwarded: integer("points_awarded"),
    reviewedById: text("reviewed_by_id").references(() => user.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("assignment_task_mentee_idx").on(t.taskId, t.menteeId),
    index("assignment_mentee_idx").on(t.menteeId),
    index("assignment_status_idx").on(t.status),
  ],
);

/** A mentee's note for one day of work on an assignment. */
/* ----------------------------------------------------------- roadmaps -- */

/** A fellowship track, e.g. Frontend. Shared by every clan in the workspace. */
export const roadmap = pgTable("roadmap", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  summary: text("summary").notNull().default(""),
  position: integer("position").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/**
 * One step on a roadmap. Tasks copy its content when assigned and keep a
 * "roadmap/item" reference, so editing or deleting a step never changes work already given out.
 */
export const roadmapItem = pgTable(
  "roadmap_item",
  {
    roadmapId: text("roadmap_id")
      .notNull()
      .references(() => roadmap.id, { onDelete: "cascade" }),
    id: text("id").notNull(),
    section: text("section").notNull(),
    title: text("title").notNull(),
    kind: text("kind", { enum: TASK_KINDS }).notNull().default("assignment"),
    pace: text("pace"),
    minDays: integer("min_days"),
    maxDays: integer("max_days"),
    videoHours: real("video_hours"),
    brief: text("brief"),
    deliverable: text("deliverable"),
    links: jsonb("links").$type<{ label: string; url: string }[]>().notNull().default([]),
    position: integer("position").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [primaryKey({ columns: [t.roadmapId, t.id] })],
);

/** Small key-value settings the app keeps for itself, such as which roadmap content version is loaded. */
export const appSetting = pgTable("app_setting", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: updatedAt(),
});

export const progressLog = pgTable(
  "progress_log",
  {
    id: id(),
    assignmentId: text("assignment_id")
      .notNull()
      .references(() => assignment.id, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    note: text("note").notNull(),
    minutes: integer("minutes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("progress_assignment_day_idx").on(t.assignmentId, t.day)],
);

export const ACTIVITY_KINDS = [
  "comment",
  "started",
  "submitted",
  "approved",
  "changes_requested",
] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

/** Timeline on an assignment: comments, submissions and review decisions. */
export const activity = pgTable(
  "activity",
  {
    id: id(),
    assignmentId: text("assignment_id")
      .notNull()
      .references(() => assignment.id, { onDelete: "cascade" }),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    kind: text("kind", { enum: ACTIVITY_KINDS }).notNull().default("comment"),
    body: text("body"),
    createdAt: createdAt(),
  },
  (t) => [index("activity_assignment_idx").on(t.assignmentId, t.createdAt), index("activity_created_idx").on(t.createdAt)],
);

/* ---------------------------------------------------------- attendance -- */

export const meeting = pgTable(
  "meeting",
  {
    id: id(),
    clanId: text("clan_id")
      .notNull()
      .references(() => clan.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    durationMinutes: integer("duration_minutes").notNull().default(60),
    location: text("location"),
    agenda: text("agenda"),
    createdById: text("created_by_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("meeting_clan_idx").on(t.clanId, t.startsAt)],
);

export const ATTENDANCE_STATUSES = ["present", "late", "excused", "absent"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const attendance = pgTable(
  "attendance",
  {
    meetingId: text("meeting_id")
      .notNull()
      .references(() => meeting.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text("status", { enum: ATTENDANCE_STATUSES }).notNull(),
    note: text("note"),
    markedById: text("marked_by_id").references(() => user.id, { onDelete: "set null" }),
    markedAt: timestamp("marked_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.meetingId, t.userId] }), index("attendance_user_idx").on(t.userId)],
);

/* --------------------------------------------------------- community -- */

/** clanId null means the post goes to every clan in the workspace. */
export const announcement = pgTable(
  "announcement",
  {
    id: id(),
    clanId: text("clan_id").references(() => clan.id, { onDelete: "cascade" }),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    pinned: boolean("pinned").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("announcement_clan_idx").on(t.clanId)],
);

/** Private notes mentors keep on a mentee. Mentees never see these. */
export const menteeNote = pgTable(
  "mentee_note",
  {
    id: id(),
    clanId: text("clan_id")
      .notNull()
      .references(() => clan.id, { onDelete: "cascade" }),
    menteeId: text("mentee_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    authorId: text("author_id").references(() => user.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("mentee_note_mentee_idx").on(t.clanId, t.menteeId)],
);

export const notification = pgTable(
  "notification",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body"),
    href: text("href"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("notification_user_idx").on(t.userId, t.createdAt)],
);

/* ----------------------------------------------------------- relations -- */

export const userRelations = relations(user, ({ many }) => ({
  memberships: many(membership),
  assignments: many(assignment),
}));

export const clanRelations = relations(clan, ({ many }) => ({
  memberships: many(membership),
  tasks: many(task),
  meetings: many(meeting),
  invites: many(invite),
}));

export const membershipRelations = relations(membership, ({ one }) => ({
  clan: one(clan, { fields: [membership.clanId], references: [clan.id] }),
  user: one(user, { fields: [membership.userId], references: [user.id] }),
}));

export const inviteRelations = relations(invite, ({ one }) => ({
  clan: one(clan, { fields: [invite.clanId], references: [clan.id] }),
}));

export const taskRelations = relations(task, ({ one, many }) => ({
  clan: one(clan, { fields: [task.clanId], references: [clan.id] }),
  createdBy: one(user, { fields: [task.createdById], references: [user.id] }),
  assignments: many(assignment),
}));

export const assignmentRelations = relations(assignment, ({ one, many }) => ({
  task: one(task, { fields: [assignment.taskId], references: [task.id] }),
  mentee: one(user, { fields: [assignment.menteeId], references: [user.id] }),
  logs: many(progressLog),
  activity: many(activity),
}));

export const progressLogRelations = relations(progressLog, ({ one }) => ({
  assignment: one(assignment, { fields: [progressLog.assignmentId], references: [assignment.id] }),
}));

export const activityRelations = relations(activity, ({ one }) => ({
  assignment: one(assignment, { fields: [activity.assignmentId], references: [assignment.id] }),
  author: one(user, { fields: [activity.authorId], references: [user.id] }),
}));

export const meetingRelations = relations(meeting, ({ one, many }) => ({
  clan: one(clan, { fields: [meeting.clanId], references: [clan.id] }),
  attendance: many(attendance),
}));

export const attendanceRelations = relations(attendance, ({ one }) => ({
  meeting: one(meeting, { fields: [attendance.meetingId], references: [meeting.id] }),
  user: one(user, { fields: [attendance.userId], references: [user.id] }),
}));

export const announcementRelations = relations(announcement, ({ one }) => ({
  clan: one(clan, { fields: [announcement.clanId], references: [clan.id] }),
  author: one(user, { fields: [announcement.authorId], references: [user.id] }),
}));

export const menteeNoteRelations = relations(menteeNote, ({ one }) => ({
  author: one(user, { fields: [menteeNote.authorId], references: [user.id] }),
}));

export type User = typeof user.$inferSelect;
export type Clan = typeof clan.$inferSelect;
export type Task = typeof task.$inferSelect;
export type Assignment = typeof assignment.$inferSelect;
export type Meeting = typeof meeting.$inferSelect;
export type Announcement = typeof announcement.$inferSelect;
