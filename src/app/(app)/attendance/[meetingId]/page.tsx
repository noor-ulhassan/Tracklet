import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MeetingRegisterPage } from "@/features/attendance/register-page";
import { getMeetingRegister } from "@/server/queries/mentor";
import { requireMentorPage } from "@/server/session";

export const metadata: Metadata = { title: "Attendance" };

export default async function MeetingPage({ params }: PageProps<"/attendance/[meetingId]">) {
  const { meetingId } = await params;
  const viewer = await requireMentorPage();
  const data = await getMeetingRegister(meetingId);
  if (!data || data.meeting.clanId !== viewer.clan.id) notFound();
  return <MeetingRegisterPage data={data} />;
}
