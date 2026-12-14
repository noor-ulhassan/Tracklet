import type { Metadata } from "next";
import { AnnouncementsPage } from "@/features/announcements/announcements-page";
import { requireClan } from "@/server/session";

export const metadata: Metadata = { title: "Announcements" };

export default async function Page() {
  const viewer = await requireClan();
  return <AnnouncementsPage viewer={viewer} />;
}
