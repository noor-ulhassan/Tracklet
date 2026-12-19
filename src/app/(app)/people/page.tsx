import type { Metadata } from "next";
import { MentorPeople } from "@/features/people/mentor-people";
import { MyClan } from "@/features/people/my-clan";
import { requireClan } from "@/server/session";

export const metadata: Metadata = { title: "People" };

export default async function PeoplePage({ searchParams }: PageProps<"/people">) {
  const viewer = await requireClan();
  const { filter } = await searchParams;
  return viewer.clan.role === "mentor" ? <MentorPeople viewer={viewer} filter={Array.isArray(filter) ? filter[0] : filter} /> : <MyClan viewer={viewer} />;
}
