import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app/bits";
import { RoadmapPicker } from "@/features/tasks/roadmap-picker";
import { TaskForm } from "@/features/tasks/task-form";
import { getRoadmaps } from "@/server/queries/roadmaps";
import { cn } from "@/lib/utils";
import { getClanMembers, getRoadmapUse } from "@/server/queries/mentor";
import { requireMentorPage } from "@/server/session";

export const metadata: Metadata = { title: "New task" };

export default async function Page({ searchParams }: PageProps<"/tasks/new">) {
  const [viewer, { from, mentee }] = await Promise.all([requireMentorPage(), searchParams]);
  const menteeParam = Array.isArray(mentee) ? mentee[0] : mentee;
  const fromRoadmap = from === "roadmap";
  const [members, { given, assigned }, roadmaps] = await Promise.all([
    getClanMembers(viewer.clan.id),
    fromRoadmap ? getRoadmapUse(viewer.clan.id) : { given: {}, assigned: [] },
    fromRoadmap ? getRoadmaps() : [],
  ]);
  const mentees = members.filter((m) => m.role === "mentee").map((m) => ({ id: m.id, name: m.name }));
  const preset = mentees.find((m) => m.id === menteeParam) ?? null;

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
      {preset ? (
        <p className="mb-4 rounded-xl bg-pine-wash px-4 py-3 text-sm text-pine-deep">
          Assigning to <span className="font-medium">{preset.name}</span>. You can still add more people below.
        </p>
      ) : null}
      <nav className="mb-6 flex gap-1 rounded-xl border bg-card p-1" aria-label="How to create a task">
        <Link href={`/tasks/new${preset ? `?mentee=${preset.id}` : ""}`} className={tab(!fromRoadmap)} aria-current={!fromRoadmap ? "page" : undefined}>
          Write your own
        </Link>
        <Link href={`/tasks/new?from=roadmap${preset ? `&mentee=${preset.id}` : ""}`} className={tab(fromRoadmap)} aria-current={fromRoadmap ? "page" : undefined}>
          From a roadmap
        </Link>
      </nav>
      {fromRoadmap ? (
        <RoadmapPicker clanId={viewer.clan.id} roadmaps={roadmaps} mentees={mentees} assigned={assigned} given={given} presetMenteeId={preset?.id} />
      ) : (
        <TaskForm clanId={viewer.clan.id} mentees={mentees} presetMenteeId={preset?.id} />
      )}
    </div>
  );
}
