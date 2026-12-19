import Link from "next/link";
import { formatDays } from "@/lib/estimate";
import { ChevronDown, Pencil, Plus, Route } from "lucide-react";
import { and, count, eq, isNotNull } from "drizzle-orm";
import { KIND_META, PageHeader, StatusPill } from "@/components/app/bits";
import { RoadmapDetails } from "@/components/app/roadmap-details";
import { buttonVariants } from "@/components/ui/button";
import type { Roadmap } from "@/data/roadmaps";
import { db } from "@/db";
import { assignment, task, type AssignmentStatus } from "@/db/schema";
import { AssignDrawer } from "@/features/tasks/assign-drawer";
import { DeleteRoadmapStep, RoadmapStepEditor } from "@/features/tasks/roadmap-step-editor";
import { cn } from "@/lib/utils";
import { getMenteeWork } from "@/server/queries/mentee";
import { getRoadmaps } from "@/server/queries/roadmaps";
import type { Viewer } from "@/server/session";

type Mine = { id: string; status: AssignmentStatus };

/**
 * Every fellowship roadmap, item by item. Each item opens to show what it includes.
 * Mentees see where they are on it; mentors see how many mentees have each item.
 */
export async function RoadmapBrowser({
  viewer,
  roadmapId,
}: {
  viewer: Viewer & { clan: NonNullable<Viewer["clan"]> };
  roadmapId?: string;
}) {
  const isMentor = viewer.clan.role === "mentor";
  const mine = new Map<string, Mine>();
  const given = new Map<string, number>();

  const [ROADMAPS, rows, work] = await Promise.all([
    getRoadmaps(),
    isMentor
      ? db
          .select({ ref: task.roadmapItem, n: count(assignment.id) })
          .from(task)
          .innerJoin(assignment, eq(assignment.taskId, task.id))
          .where(and(eq(task.clanId, viewer.clan.id), isNotNull(task.roadmapItem)))
          .groupBy(task.roadmapItem)
      : Promise.resolve([]),
    isMentor ? Promise.resolve([]) : getMenteeWork(viewer.clan.id, viewer.user.id),
  ]);
  for (const r of rows) given.set(r.ref as string, Number(r.n));
  for (const w of work) if (w.roadmapItem) mine.set(w.roadmapItem, { id: w.id, status: w.status });
  if (ROADMAPS.length === 0) return null;

  const started = (r: Roadmap) => r.items.filter((i) => mine.has(`${r.id}/${i.id}`)).length;
  const fallback = isMentor ? ROADMAPS[0] : (ROADMAPS.find((r) => started(r) > 0) ?? ROADMAPS[0]);
  const roadmap = ROADMAPS.find((r) => r.id === roadmapId) ?? fallback;

  const sections = new Map<string, Roadmap["items"]>();
  for (const item of roadmap.items) sections.set(item.section, [...(sections.get(item.section) ?? []), item]);

  const sectionNames = [...sections.keys()];
  const doneHere = roadmap.items.filter((i) => mine.get(`${roadmap.id}/${i.id}`)?.status === "done").length;
  const assignedHere = started(roadmap);

  return (
    <div>
      <PageHeader
        title="Roadmaps"
        description={
          isMentor
            ? "The fellowship tracks. Open any step to see what it includes before you assign it."
            : "The fellowship tracks. Open any step to see what it includes. Your mentor assigns the ones you work on."
        }
        actions={
          isMentor ? (
            <>
              <RoadmapStepEditor roadmapId={roadmap.id} roadmapTitle={roadmap.title} sections={sectionNames} className={buttonVariants({ variant: "outline" })}>
                <Plus /> Add a step
              </RoadmapStepEditor>
              <AssignDrawer className={buttonVariants()}>
                <Route /> Assign from a roadmap
              </AssignDrawer>
            </>
          ) : null
        }
      />

      <nav aria-label="Roadmaps" className="mb-5 flex gap-1 overflow-x-auto rounded-2xl border bg-card p-1.5 [scrollbar-width:none]">
        {ROADMAPS.map((r) => {
          const n = isMentor ? 0 : started(r);
          const on = r.id === roadmap.id;
          return (
            <Link
              key={r.id}
              href={`/roadmaps?r=${r.id}`}
              scroll={false}
              aria-current={on ? "page" : undefined}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
                on ? "bg-pine text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-ink",
              )}
            >
              {r.title}
              {n > 0 ? <span className={cn("rounded-full px-1.5 text-xs tabular", on ? "bg-white/20" : "bg-pine-wash text-pine-deep")}>{n}</span> : null}
            </Link>
          );
        })}
      </nav>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-[60ch] text-[0.95rem] text-muted-foreground">{roadmap.summary}</p>
        {!isMentor && assignedHere > 0 ? (
          <div className="w-full max-w-xs">
            <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
              <span>Your progress</span>
              <span className="tabular">
                {doneHere} of {assignedHere} assigned done
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={doneHere} aria-valuemin={0} aria-valuemax={assignedHere} aria-label="Your progress on this roadmap">
              <div className="h-full rounded-full bg-pine" style={{ width: `${(doneHere / assignedHere) * 100}%` }} />
            </div>
          </div>
        ) : null}
      </div>

      {roadmap.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
          <p className="font-medium text-ink">No steps on this roadmap yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {isMentor ? "Add the first step. Mentors can assign it as soon as it is saved." : "Your mentors haven't added steps here yet."}
          </p>
          {isMentor ? (
            <RoadmapStepEditor roadmapId={roadmap.id} roadmapTitle={roadmap.title} sections={sectionNames} className={cn(buttonVariants(), "mt-4")}>
              <Plus /> Add a step
            </RoadmapStepEditor>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-6">
        {[...sections.entries()].map(([section, items]) => (
          <section key={section} className="rounded-2xl border bg-card shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b px-5 py-3">
              <h2 className="font-heading text-base font-semibold text-ink">{section}</h2>
              {isMentor ? (
                <RoadmapStepEditor
                  roadmapId={roadmap.id}
                  roadmapTitle={roadmap.title}
                  sections={sectionNames}
                  section={section}
                  className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-sm font-medium text-pine transition-colors hover:bg-pine-wash"
                >
                  <Plus className="size-4" /> Add a step here
                </RoadmapStepEditor>
              ) : null}
            </div>
            <ul className="divide-y">
              {items.map((item) => {
                const ref = `${roadmap.id}/${item.id}`;
                const own = mine.get(ref);
                const n = given.get(ref) ?? 0;
                const Icon = KIND_META[item.kind].icon;
                return (
                  <li key={item.id}>
                    <details className="group">
                      <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-3.5 transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-pine-wash text-pine">
                          <Icon className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium text-ink">{item.title}</span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            {KIND_META[item.kind].label}
                            {formatDays(item.minDays, item.maxDays) ? `, ${formatDays(item.minDays, item.maxDays)}` : ""}
                            {item.links.length ? `, ${item.links.length} ${item.links.length === 1 ? "link" : "links"}` : ""}
                          </span>
                        </span>
                        {own ? <StatusPill status={own.status} className="hidden sm:inline-flex" /> : null}
                        {isMentor && n > 0 ? (
                          <span className="hidden rounded-full bg-mint px-2.5 py-0.5 text-xs font-medium text-mint-ink sm:inline">
                            {n} {n === 1 ? "mentee has it" : "mentees have it"}
                          </span>
                        ) : null}
                        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
                      </summary>
                      <div className="border-t border-dashed bg-paper/50 px-5 py-4 sm:pl-[4.25rem]">
                        <RoadmapDetails item={item} />
                        {isMentor ? (
                          <div className="mt-4 flex flex-wrap gap-2">
                            <RoadmapStepEditor
                              roadmapId={roadmap.id}
                              roadmapTitle={roadmap.title}
                              sections={sectionNames}
                              item={item}
                              className={buttonVariants({ size: "sm", variant: "outline" })}
                            >
                              <Pencil /> Edit step
                            </RoadmapStepEditor>
                            <DeleteRoadmapStep
                              roadmapId={roadmap.id}
                              item={item}
                              className={cn(buttonVariants({ size: "sm", variant: "ghost" }), "text-late hover:bg-coral hover:text-coral-ink")}
                            />
                          </div>
                        ) : own ? (
                          <Link href={`/assignments/${own.id}`} className={cn(buttonVariants({ size: "sm" }), "mt-4")}>
                            Open your task
                          </Link>
                        ) : !isMentor ? (
                          <p className="mt-4 text-xs text-muted-foreground">Not assigned to you yet.</p>
                        ) : null}
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
