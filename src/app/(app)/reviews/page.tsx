import type { Metadata } from "next";
import { requireMentorPage } from "@/server/session";
import { ReviewQueue } from "@/features/tasks/review-queue";

export const metadata: Metadata = { title: "Reviews" };

export default async function Page({ searchParams }: PageProps<"/reviews">) {
  const [viewer, { open }] = await Promise.all([requireMentorPage(), searchParams]);
  return <ReviewQueue clanId={viewer.clan.id} openId={typeof open === "string" ? open : undefined} />;
}
