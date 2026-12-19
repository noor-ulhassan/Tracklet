import type { Metadata } from "next";
import { MenteeRecord } from "@/features/people/record";
import { requireMentorPage } from "@/server/session";

export const metadata: Metadata = { title: "Mentee record" };

export default async function PersonPage({ params, searchParams }: PageProps<"/people/[userId]">) {
  const [{ userId }, { tab, show }, viewer] = await Promise.all([params, searchParams, requireMentorPage()]);
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return <MenteeRecord viewer={viewer} userId={userId} tab={one(tab)} show={one(show)} />;
}
