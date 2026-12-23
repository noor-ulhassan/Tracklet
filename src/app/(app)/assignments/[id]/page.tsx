import { ResourceList } from "@/components/app/resources";
import { formatVideo, taskEstimate } from "@/lib/estimate";
import { getRoadmaps } from "@/server/queries/roadmaps";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, ExternalLink } from "lucide-react";
import { Avatar, KIND_META, KindIcon, Panel, StatusPill } from "@/components/app/bits";
import { RichText } from "@/components/app/rich-text";
import {
  AssignmentActions,
  CommentBox,
  ProgressLog,
  ReviewPanel,
  Timeline,
} from "@/features/assignment/parts";
import { addDays, dayKey, diffDays, dueLabel, formatShortDate, timeAgo, today } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { getAssignmentDetail } from "@/server/queries/shared";
import { isOpen, isOverdue } from "@/server/queries/stats";
import { getViewer } from "@/server/session";

export const metadata: Metadata = { title: "Task" };

export default async function AssignmentPage({ params }: PageProps<"/assignments/[id]">) {
  const { id } = await params;
  const [viewer, detail, roadmaps] = await Promise.all([getViewer(), getAssignmentDetail(id), getRoadmaps()]);
  if (!detail) notFound();

  const { assignment: a, task: t, mentee, logs, timeline } = detail;
  const roadmapOf = t.roadmapItem ? roadmaps.find((r) => t.roadmapItem!.startsWith(`${r.id}/`)) : undefined;
  const isOwner = a.menteeId === viewer.user.id;
  const asMentor = viewer.clans.some((c) => c.id === t.clanId && c.role === "mentor");
  if (!isOwner && !asMentor) notFound();

  const todayKey = today();
  const overdue = isOverdue({ status: a.status, dueDate: t.dueDate }, todayKey);
  // Late only matters while work is still open; finished work just shows its due date.
  const due = isOpen(a.status) ? dueLabel(t.dueDate, todayKey) : t.dueDate ? `Due ${formatShortDate(t.dueDate)}` : null;

  // Days a mentee could log: from when the task was assigned until today, capped at two weeks back.
  const firstDay = dayKey(a.startedAt ?? a.createdAt);
  const span = Math.min(Math.max(diffDays(todayKey, firstDay), 0), 13);
  const loggableDays = Array.from({ length: span + 1 }, (_, i) => addDays(todayKey, -i));
  const plannedDays = t.dueDate ? Math.max(diffDays(t.dueDate, dayKey(a.createdAt)) + 1, 1) : null;

  const lastAsk = [...timeline].reverse().find((e) => e.kind === "changes_requested" && e.body);
  const timelineItems = timeline.map((e) => ({
    id: e.id,
    kind: e.kind,
    body: e.body,
    createdAt: e.createdAt.toISOString(),
    authorName: e.authorName ?? "Someone",
    authorImage: e.authorImage,
    isMentee: e.authorId === a.menteeId,
  }));

  const details = (
    <Panel title="Details">
      <dl className="divide-y text-sm">
        {[
          ["Due", t.dueDate ? formatShortDate(t.dueDate) : "No due date"],
          ["Assigned", formatShortDate(dayKey(a.createdAt))],
          ["Started", a.startedAt ? formatShortDate(dayKey(a.startedAt)) : "Not yet"],
          ["Sent for review", a.submittedAt ? formatShortDate(dayKey(a.submittedAt)) : "Not yet"],
          ["Points", a.pointsAwarded !== null ? `${a.pointsAwarded} of ${t.points}` : `${t.points} available`],
        ].map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 px-5 py-2.5">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="text-right text-ink tabular">{v}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
        {isOwner ? (
          <Link href="/tasks" className="hover:text-ink">
            My tasks
          </Link>
        ) : (
          <>
            <Link href={`/tasks/${t.id}`} className="hover:text-ink">
              {t.title}
            </Link>
          </>
        )}
        <ChevronRight className="size-3.5" />
        <span className="truncate text-ink">{isOwner ? t.title : mentee.name}</span>
      </nav>

      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <KindIcon kind={t.kind} /> {KIND_META[t.kind].label}
          </span>
          {due ? <span className={cn(overdue && "font-medium text-late")}>{due}</span> : null}
          <span>{t.points} points</span>
          {taskEstimate(t) ? <span>{taskEstimate(t)}</span> : null}
          {t.videoHours ? <span>{formatVideo(t.videoHours)}</span> : null}
        </div>
        <h1 className="max-w-[32ch] text-[2rem] leading-tight font-semibold tracking-[-0.02em] text-ink">{t.title}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <StatusPill status={a.status} />
          {!isOwner ? (
            <Link href={`/people/${mentee.id}`} className="inline-flex items-center gap-2 text-sm text-ink hover:underline">
              <Avatar name={mentee.name} image={mentee.image} size="sm" /> {mentee.name}
            </Link>
          ) : null}
        </div>
      </header>

      {/* On smaller screens: the brief, then what to do about it, then the log. */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px] xl:grid-rows-[auto_1fr]">
        <div className="min-w-0">
          <Panel
            title="What you'll work on"
            bodyClassName="space-y-5 px-5 py-5"
            action={
              roadmapOf ? (
                <Link href={`/roadmaps?r=${roadmapOf.id}`} className="text-sm font-medium text-pine hover:underline">
                  Part of the {roadmapOf.title} roadmap
                </Link>
              ) : undefined
            }
          >
            {t.brief ? <RichText text={t.brief} /> : <p className="text-sm text-muted-foreground">No extra instructions.</p>}
            {t.resourceUrl ? (
              <a
                href={t.resourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium text-pine hover:bg-pine-wash"
              >
                <ExternalLink className="size-4" /> Open the material
              </a>
            ) : null}
            <ResourceList resources={t.resources} />
            {t.deliverable ? (
              <div className="rounded-xl bg-muted px-4 py-3">
                <p className="text-xs font-medium text-muted-foreground">What to hand in</p>
                <p className="mt-1 text-[0.95rem] text-ink">{t.deliverable}</p>
              </div>
            ) : null}
          </Panel>

        </div>

        <div className="order-last min-w-0 space-y-6 xl:order-none xl:col-start-1 xl:row-start-2">
          <div id="log" className="scroll-mt-20">
            <ProgressLog
              assignmentId={a.id}
              canEdit={isOwner && a.status !== "done"}
              days={loggableDays}
              todayKey={todayKey}
              plannedDays={plannedDays}
              entries={logs.map((l) => ({ id: l.id, day: l.day, note: l.note, minutes: l.minutes }))}
              menteeFirstName={mentee.name.split(" ")[0]}
              isOwner={isOwner}
            />
          </div>

          <Panel title="Conversation">
            <Timeline items={timelineItems} />
            <div className="border-t px-5 py-4">
              <CommentBox assignmentId={a.id} placeholder={isOwner ? "Ask your mentors a question" : `Message ${mentee.name.split(" ")[0]}`} />
            </div>
          </Panel>
          <div className="xl:hidden">{details}</div>
        </div>

        <aside className="flex min-w-0 flex-col gap-6 xl:sticky xl:top-6 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:self-start">
          {isOwner ? (
            <AssignmentActions
              assignmentId={a.id}
              status={a.status}
              needsLink={t.kind === "assignment" || t.kind === "project"}
              submittedAt={a.submittedAt?.toISOString() ?? null}
              completedAt={a.completedAt?.toISOString() ?? null}
              pointsAwarded={a.pointsAwarded}
              submissionUrl={a.submissionUrl}
              submissionNote={a.submissionNote}
              feedback={lastAsk ? { body: lastAsk.body!, author: lastAsk.authorName ?? "Your mentor", when: timeAgo(lastAsk.createdAt) } : null}
            />
          ) : (
            <ReviewPanel
              assignmentId={a.id}
              status={a.status}
              defaultPoints={t.points}
              pointsAwarded={a.pointsAwarded}
              submittedAt={a.submittedAt?.toISOString() ?? null}
              submissionUrl={a.submissionUrl}
              submissionNote={a.submissionNote}
              menteeFirstName={mentee.name.split(" ")[0]}
            />
          )}

          <div className="hidden xl:block">{details}</div>
        </aside>
      </div>
    </div>
  );
}
