import type { Metadata } from "next";
import { requireMentorPage } from "@/server/session";
import { ReviewQueue } from "@/features/tasks/review-queue";

export const metadata: Metadata = { title: "Reviews" };

export default async function Page() {
  const viewer = await requireMentorPage();
  return <ReviewQueue clanId={viewer.clan.id} />;
}
