import type { Metadata } from "next";
import { MentorPeople } from "@/features/people/mentor-people";
import { MyClan } from "@/features/people/my-clan";
import { requireClan } from "@/server/session";

export const metadata: Metadata = { title: "People" };

export default async function PeoplePage() {
  const viewer = await requireClan();
  return viewer.clan.role === "mentor" ? <MentorPeople viewer={viewer} /> : <MyClan viewer={viewer} />;
}
