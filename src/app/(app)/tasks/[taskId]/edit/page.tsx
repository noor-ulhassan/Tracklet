import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/app/bits";
import { TaskForm } from "@/features/tasks/task-form";
import { getClanMembers, getTaskOverview } from "@/server/queries/mentor";
import { requireMentorPage } from "@/server/session";

export const metadata: Metadata = { title: "Edit task" };

export default async function Page({ params }: PageProps<"/tasks/[taskId]/edit">) {
  const viewer = await requireMentorPage();
  const { taskId } = await params;
  const overview = await getTaskOverview(taskId);
  if (!overview || overview.task.clanId !== viewer.clan.id) notFound();
  const { task, assignments } = overview;
  const mentees = (await getClanMembers(viewer.clan.id))
    .filter((m) => m.role === "mentee")
    .map((m) => ({ id: m.id, name: m.name }));
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Edit task" description={task.title} />
      <TaskForm
        clanId={viewer.clan.id}
        mentees={mentees}
        task={{
          id: task.id,
          title: task.title,
          kind: task.kind,
          dueDate: task.dueDate,
          estimateHours: task.estimateHours,
          estimateMinDays: task.estimateMinDays,
          estimateMaxDays: task.estimateMaxDays,
          points: task.points,
          resourceUrl: task.resourceUrl,
          brief: task.brief,
          deliverable: task.deliverable,
          audience: task.audience,
          menteeIds: assignments.map((a) => a.menteeId),
        }}
      />
    </div>
  );
}
