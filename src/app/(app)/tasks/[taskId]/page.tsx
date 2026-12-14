import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireMentorPage } from "@/server/session";
import { getTaskOverview } from "@/server/queries/mentor";
import { TaskOverview } from "@/features/tasks/task-overview";

export const metadata: Metadata = { title: "Task" };

export default async function Page({ params }: PageProps<"/tasks/[taskId]">) {
  const viewer = await requireMentorPage();
  const { taskId } = await params;
  const overview = await getTaskOverview(taskId);
  if (!overview || overview.task.clanId !== viewer.clan.id) notFound();
  return <TaskOverview overview={overview} />;
}
