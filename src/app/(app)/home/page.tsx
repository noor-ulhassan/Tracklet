import type { Metadata } from "next";
import { MenteeHome } from "@/features/mentee/home";
import { MentorHome } from "@/features/mentor/home";
import { requireClan } from "@/server/session";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage() {
  const viewer = await requireClan();
  return viewer.clan.role === "mentor" ? <MentorHome viewer={viewer} /> : <MenteeHome viewer={viewer} />;
}
