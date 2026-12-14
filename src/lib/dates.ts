import { APP_TIMEZONE } from "@/lib/brand";

/** "YYYY-MM-DD" for a moment, as seen on the clan's wall clock. */
export function dayKey(date: Date = new Date(), timeZone = APP_TIMEZONE): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function today(): string {
  return dayKey(new Date());
}

/** Parses a "YYYY-MM-DD" key at noon UTC so formatting never slips a day. */
export function fromDayKey(key: string): Date {
  return new Date(`${key}T12:00:00Z`);
}

export function addDays(key: string, days: number): string {
  const d = fromDayKey(key);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function diffDays(a: string, b: string): number {
  return Math.round((fromDayKey(a).getTime() - fromDayKey(b).getTime()) / 86_400_000);
}

/** Monday-first week containing the given day. */
export function weekOf(key: string): string[] {
  const weekday = (fromDayKey(key).getUTCDay() + 6) % 7; // Mon = 0
  const monday = addDays(key, -weekday);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...opts });
const shortDay = fmt({ weekday: "short", day: "numeric", month: "short" });
const longDay = fmt({ weekday: "long", day: "numeric", month: "long" });
const dayMonth = fmt({ day: "numeric", month: "short" });
const dayMonthYear = fmt({ day: "numeric", month: "short", year: "numeric" });

/** "Mon, 14 Dec" */
export function formatDay(key: string) {
  return shortDay.format(fromDayKey(key));
}
/** "Monday, 14 December" */
export function formatLongDay(key: string) {
  return longDay.format(fromDayKey(key));
}
/** "14 Dec", or "14 Dec 2027" when not this year. */
export function formatShortDate(key: string) {
  const sameYear = key.slice(0, 4) === today().slice(0, 4);
  return (sameYear ? dayMonth : dayMonthYear).format(fromDayKey(key));
}

/** Human distance to a due date: "Due today", "Due tomorrow", "3 days late". */
export function dueLabel(due: string | null, ref: string = today()): string | null {
  if (!due) return null;
  const d = diffDays(due, ref);
  if (d === 0) return "Due today";
  if (d === 1) return "Due tomorrow";
  if (d > 1 && d < 7) return `Due ${shortDay.format(fromDayKey(due)).split(",")[0]}`;
  if (d >= 7) return `Due ${formatShortDate(due)}`;
  if (d === -1) return "1 day late";
  return `${-d} days late`;
}

/** Time of a meeting on the clan's clock: "Sat 19 Dec, 8:00 pm". */
export function formatMeetingTime(at: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TIMEZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(at);
}

export function formatClock(at: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TIMEZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(at);
}

/** "5 min ago", "yesterday", "12 Dec". */
export function timeAgo(at: Date, now = new Date()) {
  const s = Math.round((now.getTime() - at.getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const days = diffDays(dayKey(now), dayKey(at));
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return formatShortDate(dayKey(at));
}

/**
 * Converts a wall-clock "YYYY-MM-DDTHH:mm" in the app timezone to a real Date.
 * Used by the meeting form, which works in clan time regardless of the browser.
 */
export function zonedToDate(local: string, timeZone = APP_TIMEZONE): Date {
  const asUtc = new Date(`${local}:00Z`);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(asUtc);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const seenAsUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  const offset = seenAsUtc - asUtc.getTime();
  return new Date(asUtc.getTime() - offset);
}

/** Inverse of zonedToDate: Date to "YYYY-MM-DDTHH:mm" in the app timezone. */
export function dateToZoned(at: Date, timeZone = APP_TIMEZONE): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value;
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}
