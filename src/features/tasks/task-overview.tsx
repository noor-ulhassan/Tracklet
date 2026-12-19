import { ResourceList } from "@/components/app/resources";
import { taskEstimate } from "@/lib/estimate";
import Link from "next/link";
import { ExternalLink, Pencil } from "lucide-react";
import { Avatar, KIND_META, KindIcon, PageHeader, Panel, StatusPill, bucketMark } from "@/components/app/bits";
import { RichText } from "@/components/app/rich-text";
import { buttonVariants } from "@/components/ui/button";
import { dueLabel, formatShortDate, timeAgo, today } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { getTaskOverview } from "@/server/queries/mentor";
import { BUCKET_LABEL, bucketOf, type Bucket } from "@/server/queries/stats";

type Overview = NonNullable<Awaited<ReturnType<typeof getTaskOverview>>>;
const ORDER: Bucket[] = ["done", "waiting", "again", "todo"];

export function TaskOverview({ overview }: { overview: Overview }) {
  const { task, assignments } = overview;
  const todayKey = today();
  const counts: Record<Bucket, number> = { todo: 0, waiting: 0, again: 0, done: 0 };
  for (const a of assignments) counts[bucketOf(a.status)]++;
  const total = assignments.length;
  const meta = [
    KIND_META[task.kind].label,
    task.dueDate ? (task.dueDate < todayKey ? `Was due ${formatShortDate(task.dueDate)}` : `${dueLabel(task.dueDate, todayKey)} (${formatShortDate(task.dueDate)})`) : "No due date",
    taskEstimate(task),
    `${task.points} points`,
    task.audience === "clan" ? "Whole clan" : `${total} ${total === 1 ? "mentee" : "mentees"}`,
  ].filter(Boolean);

  return (
    <div>
      <PageHeader
        title={task.title}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <KindIcon kind={task.kind} className="size-4" />
            {meta.join(" · ")}
          </span>
        }
        actions={
          <Link href={`/tasks/${task.id}/edit`} className={buttonVariants({ variant: "outline" })}>
            <Pencil /> Edit
          </Link>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6 lg:order-2 lg:space-y-6">
          <Panel title="Progress">
            <div className="space-y-4 px-5 py-4">
              {total === 0 ? (
                <p className="text-sm text-muted-foreground">Nobody has this task yet.</p>
              ) : (
                <>
                  <div
                    role="img"
                    aria-label={ORDER.map((b) => `${counts[b]} ${BUCKET_LABEL[b].toLowerCase()}`).join(", ")}
                    className="flex h-2 overflow-hidden rounded-full bg-muted"
                  >
                    {ORDER.map((b) =>
                      counts[b] > 0 ? (
                        <span key={b} className={bucketMark(b)} style={{ width: `${(counts[b] / total) * 100}%` }} />
                      ) : null,
                    )}
                  </div>
                  <ul className="space-y-2">
                    {(["todo", "waiting", "again", "done"] as Bucket[]).map((b) => (
                      <li key={b} className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2 text-muted-foreground">
                          <span className={cn("size-2.5 rounded-full", bucketMark(b))} aria-hidden />
                          {BUCKET_LABEL[b]}
                        </span>
                        <span className="font-medium text-ink tabular">{counts[b]}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </Panel>
        </div>

        <div className="min-w-0 space-y-6 lg:order-1">
          {task.brief || task.deliverable || task.resourceUrl || task.resources.length > 0 ? (
            <Panel title="Brief">
              <div className="space-y-5 px-5 py-4">
                {task.brief ? <RichText text={task.brief} /> : null}
                {task.deliverable ? (
                  <div>
                    <p className="text-sm font-medium text-ink">What they hand in</p>
                    <p className="mt-1 text-[0.95rem] text-ink/90">{task.deliverable}</p>
                  </div>
                ) : null}
                <ResourceList resources={task.resources} />
                {task.resourceUrl ? (
                  <a
                    href={task.resourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-pine hover:underline"
                  >
                    <ExternalLink className="size-4" /> Open the resource
                  </a>
                ) : null}
              </div>
            </Panel>
          ) : null}

          <Panel title="Mentees">
            {total === 0 ? (
              <p className="px-5 py-6 text-sm text-muted-foreground">
                No mentees have this task. Edit the task to choose who gets it.
              </p>
            ) : (
              <ul className="divide-y">
                {assignments.map((a) => (
                  <li key={a.id}>
                    <Link
                      href={`/assignments/${a.id}`}
                      className={cn(
                        "flex items-center gap-3 px-5 py-3 outline-none transition-colors hover:bg-muted/60 focus-visible:bg-muted/60",
                        a.status === "submitted" && "bg-iris/30",
                      )}
                    >
                      <Avatar name={a.menteeName} image={a.menteeImage} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-ink">{a.menteeName}</span>
                        <span className="block text-xs text-muted-foreground lg:hidden">
                          {a.logDays} {a.logDays === 1 ? "day" : "days"} logged
                        </span>
                      </span>
                      <StatusPill status={a.status} />
                      <span className="hidden w-28 shrink-0 text-right text-sm text-muted-foreground tabular lg:block">
                        {a.logDays} {a.logDays === 1 ? "day" : "days"} logged
                      </span>
                      <span className="hidden w-28 shrink-0 text-right text-sm text-muted-foreground lg:block">
                        {a.submittedAt ? `Sent ${timeAgo(new Date(a.submittedAt))}` : "Not sent"}
                      </span>
                      <span className="hidden w-16 shrink-0 text-right text-sm text-muted-foreground tabular sm:block">
                        {a.pointsAwarded !== null ? `${a.pointsAwarded} pts` : "–"}
                      </span>
                      <span className="w-14 shrink-0 text-right text-sm font-medium text-pine">
                        {a.status === "submitted" ? "Review" : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
