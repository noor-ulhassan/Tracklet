import type { Metadata } from "next";
import { PageHeader } from "@/components/app/bits";
import { TaskForm } from "@/features/tasks/task-form";
import { getClanMembers } from "@/server/queries/mentor";
import { requireMentorPage } from "@/server/session";

export const metadata: Metadata = { title: "New task" };

export default async function Page() {
  const viewer = await requireMentorPage();
  const mentees = (await getClanMembers(viewer.clan.id))
    .filter((m) => m.role === "mentee")
    .map((m) => ({ id: m.id, name: m.name }));
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="New task" description="Mentees see it in their task list as soon as you save." />
      <TaskForm clanId={viewer.clan.id} mentees={mentees} />
    </div>
  );
}
