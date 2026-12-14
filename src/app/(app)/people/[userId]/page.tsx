import type { Metadata } from "next";
import { MenteeRecord } from "@/features/people/record";
import { requireMentorPage } from "@/server/session";

export const metadata: Metadata = { title: "Mentee record" };

export default async function PersonPage({ params }: PageProps<"/people/[userId]">) {
  const [{ userId }, viewer] = await Promise.all([params, requireMentorPage()]);
  return <MenteeRecord viewer={viewer} userId={userId} />;
}
