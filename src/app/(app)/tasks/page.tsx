import type { Metadata } from "next";
import { requireClan } from "@/server/session";
import { MenteeTasks } from "@/features/tasks/mentee-tasks";
import { MentorTasks } from "@/features/tasks/mentor-tasks";

export const metadata: Metadata = { title: "Tasks" };

export default async function Page({ searchParams }: PageProps<"/tasks">) {
  const viewer = await requireClan();
  if (viewer.clan.role === "mentor") return <MentorTasks viewer={viewer} />;
  const { show } = await searchParams;
  return <MenteeTasks viewer={viewer} show={Array.isArray(show) ? show[0] : show} />;
}
