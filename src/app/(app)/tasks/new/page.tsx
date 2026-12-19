import type { Metadata } from "next";
import Link from "next/link";
import { and, eq, isNotNull } from "drizzle-orm";
import { PageHeader } from "@/components/app/bits";
import { RoadmapPicker } from "@/features/tasks/roadmap-picker";
import { TaskForm } from "@/features/tasks/task-form";
import { ROADMAPS } from "@/data/roadmaps";
import { db } from "@/db";
import { task } from "@/db/schema";
import { cn } from "@/lib/utils";
import { getClanMembers } from "@/server/queries/mentor";
import { requireMentorPage } from "@/server/session";

export const metadata: Metadata = { title: "New task" };

export default async function Page({ searchParams }: PageProps<"/tasks/new">) {
  const viewer = await requireMentorPage();
  const { from } = await searchParams;
  const fromRoadmap = from === "roadmap";
  const mentees = (await getClanMembers(viewer.clan.id))
    .filter((m) => m.role === "mentee")
    .map((m) => ({ id: m.id, name: m.name }));

  const assigned = fromRoadmap
    ? (
        await db
          .select({ ref: task.roadmapItem })
          .from(task)
          .where(and(eq(task.clanId, viewer.clan.id), eq(task.audience, "clan"), isNotNull(task.roadmapItem)))
      ).map((r) => r.ref as string)
    : [];

  const tab = (active: boolean) =>
    cn(
      "inline-flex h-9 items-center rounded-lg px-3.5 text-sm font-medium transition-colors",
      active ? "bg-pine-wash text-pine-deep" : "text-muted-foreground hover:text-ink",
    );

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="New task"
        description={
          fromRoadmap
            ? "Pick tasks from the fellowship roadmaps. Mentees get the links and can log progress right away."
            : "Mentees see it in their task list as soon as you save."
        }
      />
      <nav className="mb-6 flex gap-1 rounded-xl border bg-card p-1" aria-label="How to create a task">
        <Link href="/tasks/new" className={tab(!fromRoadmap)} aria-current={!fromRoadmap ? "page" : undefined}>
          Write your own
        </Link>
        <Link href="/tasks/new?from=roadmap" className={tab(fromRoadmap)} aria-current={fromRoadmap ? "page" : undefined}>
          From a roadmap
        </Link>
      </nav>
      {fromRoadmap ? (
        <RoadmapPicker clanId={viewer.clan.id} roadmaps={ROADMAPS} mentees={mentees} assigned={assigned} />
      ) : (
        <TaskForm clanId={viewer.clan.id} mentees={mentees} />
      )}
    </div>
  );
}
