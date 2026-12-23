import Link from "next/link";
import { AlertTriangle, ArrowRight, CalendarDays, ClipboardCheck, Flag, Inbox, Plus, Users } from "lucide-react";
import { AssignDrawer } from "@/features/tasks/assign-drawer";
import { Avatar, EmptyState, Panel } from "@/components/app/bits";
import { buttonVariants } from "@/components/ui/button";
import { addDays, formatMeetingTime, formatShortDate, timeAgo, today, weekOf } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { getClanAttendanceRate, getMenteeRoster, getRecentActivity, getReviewQueue, getTaskBoard } from "@/server/queries/mentor";
import { getUpcomingMeetings } from "@/server/queries/shared";
import { formatPercent, standingOf } from "@/server/queries/stats";
import { canTakeAttendance } from "@/features/attendance/status";
import type { Viewer } from "@/server/session";
import type { ActivityKind } from "@/db/schema";

const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
const count = (n: number) => (n < WORDS.length ? WORDS[n] : String(n));
/** Request-time cutoff; server components render once per request. */
const msAgo = (ms: number) => Date.now() - ms;

const VERB: Record<ActivityKind, string> = {
  comment: "commented on",
  started: "started",
  submitted: "sent for review",
  approved: "approved",
  changes_requested: "asked for changes on",
};

export async function MentorHome({ viewer }: { viewer: Viewer & { clan: NonNullable<Viewer["clan"]> } }) {
  const { clan } = viewer;
  const todayKey = today();
  const week = weekOf(todayKey);

  const [queue, roster, board, upcoming, recent, avgAttendance] = await Promise.all([
    getReviewQueue(clan.id),
    getMenteeRoster(clan.id),
    getTaskBoard(clan.id),
    getUpcomingMeetings(clan.id, 2),
    getRecentActivity(clan.id, 10),
    getClanAttendanceRate(clan.id),
  ]);

  const behind = roster.filter((r) => r.overdue > 0).sort((a, b) => b.overdue - a.overdue);
  const quietCutoff = msAgo(5 * 86_400_000);
  const quiet = roster.filter((r) => r.overdue === 0 && (!r.lastActiveAt || r.lastActiveAt.getTime() < quietCutoff));
  const needsYou = [...behind, ...quiet];
  const attention = needsYou.slice(0, 6);
  const dueThisWeek = board.filter((t) => t.dueDate && t.dueDate >= week[0] && t.dueDate <= week[6]);
  const overdueTotal = roster.reduce((n, r) => n + r.overdue, 0);

  const steps = [
    { title: "Add your mentees", hint: "Paste their emails. They get a link to join.", href: "/people", action: "Add mentees", done: roster.length > 0 },
    { title: "Assign a first task", hint: "Give the clan something to work on this week.", href: "/tasks/new", action: "New task", done: board.length > 0 },
    { title: "Schedule a session", hint: "Mentees see it on their week, and you can take attendance.", href: "/attendance", action: "Schedule", done: upcoming.length > 0 || avgAttendance !== null },
  ];

  const sentence =
    roster.length === 0
      ? "Add your mentees to get started."
      : queue.length > 0
        ? `${count(queue.length)} ${queue.length === 1 ? "submission is" : "submissions are"} waiting for your review.`
        : behind.length > 0
          ? `${count(behind.length)} ${behind.length === 1 ? "mentee is" : "mentees are"} behind. Check in with them.`
          : "Everyone is on track. Nothing is waiting on you.";

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <h1 className="font-heading text-[2rem] leading-tight font-semibold tracking-[-0.03em] text-ink">
            Good to see you, {viewer.user.name.split(" ")[0]}
          </h1>
          <p className="mt-1.5 text-[0.95rem] text-muted-foreground">{sentence}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <AssignDrawer className={buttonVariants({ size: "lg", variant: queue.length > 0 ? "outline" : "default" })}>
            <Plus /> Assign work
          </AssignDrawer>
          {queue.length > 0 ? (
            <Link href={`/reviews?open=${queue[0].id}`} className={buttonVariants({ size: "lg" })}>
              <ClipboardCheck /> Start reviewing
            </Link>
          ) : null}
        </div>
      </section>

      {steps.some((s) => !s.done) ? (
        <Panel title="Get your clan going" action={<span className="text-sm text-muted-foreground">{steps.filter((s) => s.done).length} of {steps.length} done</span>}>
          <ul className="divide-y">
            {steps.map((s) => (
              <li key={s.title} className="flex items-center gap-3 px-5 py-3.5">
                <span
                  aria-hidden
                  className={cn("grid size-5 shrink-0 place-items-center rounded-full border text-[11px]", s.done ? "border-pine bg-pine text-primary-foreground" : "border-border")}
                >
                  {s.done ? "✓" : ""}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm font-medium", s.done ? "text-muted-foreground line-through" : "text-ink")}>{s.title}</p>
                  {s.done ? null : <p className="text-xs text-muted-foreground">{s.hint}</p>}
                </div>
                {s.done ? null : (
                  <Link href={s.href} className={buttonVariants({ size: "sm", variant: "outline" })}>
                    {s.action}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[
          { label: "Awaiting review", value: queue.length, icon: ClipboardCheck, href: "/reviews", hint: "Open the review queue", tone: queue.length ? "text-pine" : "" },
          { label: "Needs attention", value: needsYou.length, icon: AlertTriangle, href: "/people?filter=attention", hint: "See who needs support", tone: needsYou.length ? "text-late" : "" },
          { label: "Overdue tasks", value: overdueTotal, icon: Flag, href: "/tasks", hint: `Across ${behind.length} ${behind.length === 1 ? "mentee" : "mentees"}`, tone: overdueTotal ? "text-late" : "" },
          { label: "Attendance", value: formatPercent(avgAttendance), icon: Users, href: "/attendance", hint: "Late counts, excused is left out", tone: "" },
        ].map((c) => (
          <Link
            key={c.label}
            href={c.href}
            className="group flex min-h-40 flex-col justify-between rounded-2xl border bg-card p-5 shadow-sm transition-all hover:-translate-y-px hover:border-pine/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-pine"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-muted-foreground">{c.label}</span>
              <span className="grid size-10 place-items-center rounded-xl bg-pine-wash text-pine">
                <c.icon className="size-5" />
              </span>
            </div>
            <p className={cn("mt-3 font-heading text-4xl font-semibold tracking-tight text-ink tabular", c.tone)}>{c.value}</p>
            <span className="mt-3 flex items-center justify-between border-t pt-3 text-xs font-medium text-muted-foreground transition-colors group-hover:text-pine">
              {c.hint}
              <ArrowRight className="size-4" />
            </span>
          </Link>
        ))}
      </section>

      {roster.some((r) => r.total === 0) ? (
        <AssignDrawer className="flex w-full items-center justify-between gap-3 rounded-2xl border border-pine/25 bg-pine-wash px-4 py-3 text-left transition-colors hover:border-pine/50">
          <span className="inline-flex items-center gap-2 text-sm text-pine-deep">
            <Inbox className="size-4 shrink-0" />
            <span>
              <strong className="font-semibold">{roster.filter((r) => r.total === 0).length}</strong>{" "}
              {roster.filter((r) => r.total === 0).length === 1 ? "mentee has" : "mentees have"} no tasks yet. Assign work to get them started.
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-pine">
            Assign <ArrowRight className="size-4" />
          </span>
        </AssignDrawer>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          <Panel
            title="Your next check-ins"
            action={
              needsYou.length > attention.length ? (
                <Link href="/people?filter=attention" className="text-sm font-medium text-pine hover:underline">
                  See all {needsYou.length}
                </Link>
              ) : null
            }
          >
            {attention.length === 0 ? (
              <EmptyState title="Everyone is on track">
                Mentees with overdue tasks or no activity for five days show up here, with what to do next.
              </EmptyState>
            ) : (
              <ul className="space-y-2.5 p-4">
                {attention.map((r) => {
                  const standing = standingOf(r.overdue);
                  const next =
                    r.counts.waiting > 0
                      ? "Review the work they sent in"
                      : r.overdue > 0
                        ? `Help them catch up on ${r.overdue} overdue ${r.overdue === 1 ? "task" : "tasks"}`
                        : "Plan a check-in to see how they are doing";
                  return (
                    <li key={r.id}>
                      <Link
                        href={`/people/${r.id}`}
                        className="group flex items-center gap-4 rounded-xl border bg-muted/30 p-4 transition-colors hover:border-pine/40 hover:bg-muted/60"
                      >
                        <Avatar name={r.name} image={r.image} size="lg" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-semibold text-ink">{r.name}</p>
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-xs font-medium",
                                r.overdue === 0 ? "bg-muted text-muted-foreground" : standing.tone === "warn" ? "bg-butter text-butter-ink" : "bg-coral text-coral-ink",
                              )}
                            >
                              {r.overdue > 0 ? standing.label : "Quiet for 5+ days"}
                            </span>
                          </div>
                          <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-pine">
                            {next} <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                          </p>
                        </div>
                        <span className="hidden shrink-0 text-xs text-muted-foreground sm:block">
                          {r.lastActiveAt ? `Active ${timeAgo(r.lastActiveAt)}` : "No activity yet"}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel
            title="Waiting for review"
            action={
              queue.length > 0 ? (
                <Link href="/reviews" className="text-sm font-medium text-pine hover:underline">
                  All reviews
                </Link>
              ) : null
            }
          >
            {queue.length === 0 ? (
              <EmptyState title="Nothing to review">When a mentee sends work for review it shows up here.</EmptyState>
            ) : (
              <ul className="divide-y">
                {queue.slice(0, 5).map((r) => (
                  <li key={r.id} className="flex items-center gap-3 px-5 py-3.5">
                    <Avatar name={r.menteeName} image={r.menteeImage} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{r.taskTitle}</p>
                      <p className="text-xs text-muted-foreground">
                        {r.menteeName}, sent {r.submittedAt ? timeAgo(r.submittedAt) : "recently"}
                      </p>
                    </div>
                    <Link href={`/reviews?open=${r.id}`} className={buttonVariants({ size: "sm" })}>
                      Review
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>


          <Panel title="Recent activity">
            {recent.length === 0 ? (
              <EmptyState title="No activity yet">Starts, submissions and comments from your clan appear here.</EmptyState>
            ) : (
              <ul className="divide-y">
                {recent.map((a) => (
                  <li key={a.id}>
                    <Link href={`/assignments/${a.assignmentId}`} className="flex items-start gap-3 px-5 py-3 hover:bg-muted/60">
                      <Avatar name={a.authorName ?? "Someone"} image={a.authorImage} size="sm" className="mt-0.5" />
                      <p className="min-w-0 flex-1 text-sm text-muted-foreground">
                        <span className="font-medium text-ink">{a.authorName ?? "Someone"}</span> {VERB[a.kind]}{" "}
                        <span className="text-ink">{a.taskTitle}</span>
                        {a.kind !== "submitted" && a.kind !== "started" && a.authorName !== a.menteeName ? ` for ${a.menteeName}` : ""}
                      </p>
                      <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(a.createdAt)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <aside className="space-y-6">
          <Panel title="Go straight to" bodyClassName="space-y-2 p-4">
            {[
              { href: "/reviews", title: "Review submissions", hint: "Read the work, leave feedback, move to the next one." },
              { href: "/attendance", title: "Take attendance", hint: "Schedule a session or mark who came." },
              { href: "/roadmaps", title: "Browse the roadmaps", hint: "See what each step includes, then assign it." },
              { href: "/announcements", title: "Post an announcement", hint: "Everyone in the clan sees it on their home." },
            ].map((q) => (
              <Link
                key={q.href}
                href={q.href}
                className="group flex items-center justify-between gap-3 rounded-xl bg-muted/60 p-3 transition-colors hover:bg-pine-wash"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-ink">{q.title}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{q.hint}</span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-pine transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </Panel>

          <Panel title="Coming up">
            {upcoming.length === 0 ? (
              <div className="px-5 py-4 text-sm text-muted-foreground">
                No session scheduled.{" "}
                <Link href="/attendance" className="font-medium text-pine hover:underline">
                  Schedule one
                </Link>
              </div>
            ) : (
              <ul className="divide-y">
                {upcoming.map((m) => (
                  <li key={m.id} className="space-y-1 px-5 py-3.5">
                    <p className="text-sm font-medium text-ink">{m.title}</p>
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <CalendarDays className="size-3.5" /> {formatMeetingTime(m.startsAt)}
                    </p>
                    <Link href={`/attendance/${m.id}`} className="inline-block pt-1 text-sm font-medium text-pine hover:underline">
                      {canTakeAttendance(m.startsAt) ? "Take attendance" : "Open session"}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            title="Due this week"
            action={
              <Link href="/tasks/new" className="text-sm font-medium text-pine hover:underline">
                New task
              </Link>
            }
          >
            {dueThisWeek.length === 0 ? (
              <p className="px-5 py-4 text-sm text-muted-foreground">
                Nothing due between {formatShortDate(week[0])} and {formatShortDate(addDays(week[0], 6))}.
              </p>
            ) : (
              <ul className="divide-y">
                {dueThisWeek.map((t) => (
                  <li key={t.id}>
                    <Link href={`/tasks/${t.id}`} className="block px-5 py-3 hover:bg-muted/60">
                      <p className="truncate text-sm font-medium text-ink">{t.title}</p>
                      <div className="mt-2 flex items-center gap-3">
                        <div className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                          <span className="bg-butter-ink/55" style={{ width: `${t.assigned ? (t.counts.done / t.assigned) * 100 : 0}%` }} />
                          <span className="bg-iris-ink/55" style={{ width: `${t.assigned ? (t.counts.waiting / t.assigned) * 100 : 0}%` }} />
                        </div>
                        <span className="shrink-0 text-xs text-muted-foreground tabular">
                          {t.counts.done}/{t.assigned} done
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">Due {formatShortDate(t.dueDate!)}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </aside>
      </div>
    </div>
  );
}
