import { APP_TIMEZONE } from "@/lib/brand";
import type { AttendanceStatus } from "@/db/schema";

export const ATTENDANCE_ORDER: AttendanceStatus[] = ["present", "late", "excused", "absent"];

export const ATTENDANCE_LABEL: Record<AttendanceStatus, string> = {
  present: "Present",
  late: "Late",
  excused: "Excused",
  absent: "Absent",
};

export const ATTENDANCE_TONE: Record<AttendanceStatus, string> = {
  present: "bg-mint text-mint-ink",
  late: "bg-butter text-butter-ink",
  excused: "bg-iris text-iris-ink",
  absent: "bg-coral text-coral-ink",
};

/** "Pakistan Standard Time (Asia/Karachi)", built from the configured zone. */
export function zoneHint() {
  let name = APP_TIMEZONE;
  try {
    name =
      new Intl.DateTimeFormat("en-GB", { timeZone: APP_TIMEZONE, timeZoneName: "longGeneric" })
        .formatToParts(new Date())
        .find((p) => p.type === "timeZoneName")?.value ?? APP_TIMEZONE;
  } catch {
    // Fall back to the raw zone name.
  }
  return `${name} (${APP_TIMEZONE})`;
}

export function isUrl(value: string | null | undefined) {
  return Boolean(value && /^https?:\/\/\S+$/i.test(value));
}
