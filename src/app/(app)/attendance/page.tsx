import type { Metadata } from "next";
import { MenteeSessions } from "@/features/attendance/mentee-sessions";
import { MentorAttendance } from "@/features/attendance/mentor-attendance";
import { requireClan } from "@/server/session";

export const metadata: Metadata = { title: "Attendance" };

export default async function AttendancePage() {
  const viewer = await requireClan();
  return viewer.clan.role === "mentor" ? <MentorAttendance viewer={viewer} /> : <MenteeSessions viewer={viewer} />;
}
