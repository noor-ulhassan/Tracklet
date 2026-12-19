import Link from "next/link";
import { formatDays } from "@/lib/estimate";
import { RoadmapDetails } from "@/components/app/roadmap-details";
import { findByRef } from "@/data/roadmaps";
import { getRoadmaps } from "@/server/queries/roadmaps";
import { CalendarClock, CheckCircle2, ChevronDown, Hourglass, Inbox, MessageSquareText } from "lucide-react";
import { EmptyState, KIND_META, KindIcon, PageHeader, Panel, StatusPill } from "@/components/app/bits";
import { dueLabel, today } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { Viewer } from "@/server/session";
import { getMenteeWork } from "@/server/queries/mentee";
import { BUCKET_LABEL, type Bucket } from "@/server/queries/stats";

const FILTERS: Bucket[] = ["todo", "waiting", "again", "done"];
type Show = Bucket | "all";

const EMPTY: Record<Show, { title: string; body: string; icon: typeof Inbox }> = {
  todo: { title: "Nothing to do right now", body: "New tasks from your mentors show up here with their due dates.", icon: Inbox },
  waiting: {
    title: "Nothing is with your mentor",
    body: "When you send a task for review, it waits here until a mentor looks at it.",
    icon: Hourglass,
  },
  again: {
    title: "Nothing needs another look",
    body: "If a mentor asks for changes, the task moves here with their feedback.",
    icon: MessageSquareText,
  },
  done: { title: "No finished tasks yet", body: "Tasks a mentor approves are collected here.", icon: CheckCircle2 },
  all: { title: "No tasks yet", body: "Your mentors will add tasks here.", icon: Inbox },
};

export async function MenteeTasks({
  viewer,
  show: rawShow,
}: {
  viewer: Viewer & { clan: NonNullable<Viewer["clan"]> };
  show?: string;
}) {
  const show: Show = rawShow === "all" || FILTERS.includes(rawShow as Bucket) ? (rawShow as Show) : "todo";
  const [work, roadmaps] = await Promise.all([getMenteeWork(viewer.clan.id, viewer.user.id), getRoadmaps()]);
  const todayKey = today();
  const counts: Record<Show, number> = { todo: 0, waiting: 0, again: 0, done: 0, all: work.length };
  for (const w of work) counts[w.bucket]++;
  const rows = show === "all" ? work : work.filter((w) => w.bucket === show);
  const empty = EMPTY[show];

  const tabs: { key: Show; label: string }[] = [
    ...FILTERS.map((b) => ({ key: b, label: BUCKET_LABEL[b] })),
    { key: "all", label: "All" },
  ];

  return (
    <div>
      <PageHeader title="My tasks" description="Everything your mentors have given you in this clan." />

      <nav aria-label="Filter tasks" className="-mx-4 mb-5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="inline-flex gap-1 rounded-xl border bg-card p-1">
          {tabs.map((t) => {
            const active = t.key === show;
            return (
              <li key={t.key}>
                <Link
                  href={t.key === "todo" ? "/tasks" : `/tasks?show=${t.key}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex h-8 items-center gap-2 rounded-lg px-3 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    active ? "bg-pine text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-ink",
                  )}
                >
                  {t.label}
                  <span className={cn("tabular text-xs", active ? "text-primary-foreground/80" : "text-muted-foreground")}>
                    {counts[t.key]}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <Panel>
        {rows.length === 0 ? (
          <EmptyState icon={empty.icon} title={empty.title}>
            {empty.body}
          </EmptyState>
        ) : (
          <ul className="divide-y">
            {rows.map((w) => {
              const due = w.bucket === "done" ? null : dueLabel(w.dueDate, todayKey);
              const rm = findByRef(roadmaps, w.roadmapItem);
              return (
                <li key={w.id}>
                  <Link
                    href={`/assignments/${w.id}`}
                    className={cn(
                      "flex items-center gap-4 px-5 pt-3.5 outline-none transition-colors hover:bg-muted/60 focus-visible:bg-muted/60",
                      rm ? "pb-2" : "pb-3.5",
                    )}
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                      <KindIcon kind={w.kind} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-ink">{w.title}</span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                        <span>{KIND_META[w.kind].label}</span>
                        {w.bucket !== "done" && formatDays(w.estimateMinDays, w.estimateMaxDays) ? (
                          <span className="inline-flex items-center gap-1">
                            <CalendarClock className="size-3.5" aria-hidden /> {formatDays(w.estimateMinDays, w.estimateMaxDays)}
                          </span>
                        ) : null}
                        <StatusPill status={w.status} className="sm:hidden" />
                        <span className="sm:hidden tabular">
                          {due ? <span className={cn(w.overdue && "font-medium text-late")}>{due}</span> : null}
                        </span>
                      </span>
                    </span>
                    <StatusPill status={w.status} className="hidden sm:inline-flex" />
                    <span
                      className={cn(
                        "hidden w-28 shrink-0 text-right text-sm tabular sm:block",
                        w.overdue ? "font-medium text-late" : "text-muted-foreground",
                      )}
                    >
                      {w.bucket === "done" ? "Finished" : (due ?? "No due date")}
                    </span>
                    <span className="hidden w-16 shrink-0 text-right text-sm text-muted-foreground tabular md:block">
                      {w.bucket === "done" ? (w.pointsAwarded ?? 0) : w.points} pts
                    </span>
                  </Link>
                  {rm ? (
                    <details className="group/d px-5 pb-3 sm:pl-[4.25rem]">
                      <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-md text-xs font-medium text-pine hover:underline focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                        <ChevronDown className="size-3.5 transition-transform group-open/d:rotate-180" aria-hidden />
                        What&apos;s included
                        <span className="font-normal text-muted-foreground">, {rm.roadmap.title} roadmap</span>
                      </summary>
                      <div className="mt-2 rounded-xl border bg-paper/60 p-4">
                        <RoadmapDetails item={rm.item} />
                      </div>
                    </details>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
