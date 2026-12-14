import type { AssignmentStatus, AttendanceStatus } from "@/db/schema";

/**
 * The four piles a mentee's work falls into. Same names everywhere in the UI:
 * "To do", "With mentor", "Needs another look", "Done".
 */
export type Bucket = "todo" | "waiting" | "again" | "done";

export function bucketOf(status: AssignmentStatus): Bucket {
  switch (status) {
    case "todo":
    case "in_progress":
      return "todo";
    case "submitted":
      return "waiting";
    case "changes_requested":
      return "again";
    case "done":
      return "done";
  }
}

export const BUCKET_LABEL: Record<Bucket, string> = {
  todo: "To do",
  waiting: "With mentor",
  again: "Needs another look",
  done: "Done",
};

export const STATUS_LABEL: Record<AssignmentStatus, string> = {
  todo: "Not started",
  in_progress: "In progress",
  submitted: "With mentor",
  changes_requested: "Needs another look",
  done: "Done",
};

export function isOpen(status: AssignmentStatus) {
  return status === "todo" || status === "in_progress" || status === "changes_requested";
}

export function isOverdue(a: { status: AssignmentStatus; dueDate: string | null }, todayKey: string) {
  return Boolean(a.dueDate && a.dueDate < todayKey && isOpen(a.status));
}

/**
 * Attendance rate counts late as attended and leaves excused absences out.
 * Returns null when nobody has marked a session yet.
 */
export function attendanceRate(statuses: (AttendanceStatus | null)[]) {
  let attended = 0;
  let counted = 0;
  for (const s of statuses) {
    if (!s || s === "excused") continue;
    counted++;
    if (s === "present" || s === "late") attended++;
  }
  return counted === 0 ? null : attended / counted;
}

export function formatPercent(rate: number | null) {
  return rate === null ? "–" : `${Math.round(rate * 100)}%`;
}

/** Short plain-language standing used in the sidebar and rosters. */
export function standingOf(overdue: number) {
  if (overdue === 0) return { tone: "good" as const, label: "On track" };
  return {
    tone: overdue > 2 ? ("bad" as const) : ("warn" as const),
    label: `Behind on ${overdue} task${overdue === 1 ? "" : "s"}`,
  };
}
