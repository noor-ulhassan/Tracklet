import Link from "next/link";
import { formatDays, taskEstimate } from "@/lib/estimate";
import { getRoadmaps } from "@/server/queries/roadmaps";
import { ArrowRight, CalendarDays, CheckCircle2, Flag, Hourglass, ListTodo, MapPin } from "lucide-react";
import { EmptyState, KIND_META, KindIcon, Panel, StatusPill, bucketTone } from "@/components/app/bits";
import { buttonVariants } from "@/components/ui/button";
import {
  addDays,
  dayKey,
  dueLabel,
  formatClock,
  formatLongDay,
  formatMeetingTime,
  fromDayKey,
  timeAgo,
  today,
  weekOf,
  zonedToDate,
} from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { Viewer } from "@/server/session";
import { getMenteeWork, summarize, type MenteeWorkItem } from "@/server/queries/mentee";
import { getAnnouncements, getLatestFeedback, getLogCounts, getMeetingsBetween, getUpcomingMeetings } from "@/server/queries/shared";

const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
const count = (n: number) => (n < WORDS.length ? WORDS[n] : String(n));
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** The sentence at the top of the page. Says what matters most right now. */
function headline(work: MenteeWorkItem[], s: ReturnType<typeof summarize>, week: string[]) {
  const dueThisWeek = work.filter(
    (w) => (w.bucket === "todo" || w.bucket === "again") && w.dueDate && w.dueDate >= week[0] && w.dueDate <= week[6],
  ).length;
  const next = s.nextUp?.title;
  if (s.counts.again > 0)
    return `${count(s.counts.again)} ${plural(s.counts.again, "task needs", "tasks need")} another look. Start with ${next}.`;
  if (s.overdue > 0)
    return `${count(s.overdue)} ${plural(s.overdue, "task is", "tasks are")} overdue. Start with ${next}.`;
  if (dueThisWeek > 0) return `${count(dueThisWeek)} due this week. ${next} comes first.`;
  if (next) return `Nothing due this week. Keep going on ${next}.`;
  if (s.counts.waiting > 0)
    return `You're all caught up. ${count(s.counts.waiting)} ${plural(s.counts.waiting, "task is", "tasks are")} with your mentor.`;
  if (s.total === 0) return "No tasks yet. Your mentors will add them here.";
  return "Everything's done. Your mentors will add the next tasks here.";
}

export async function MenteeHome({ viewer }: { viewer: Viewer & { clan: NonNullable<Viewer["clan"]> } }) {
  const { clan, user } = viewer;
  const todayKey = today();
  const week = weekOf(todayKey);
  const weekStart = zonedToDate(`${week[0]}T00:00`);
  const weekEnd = zonedToDate(`${addDays(week[6], 1)}T00:00`);

  const [work, weekMeetings, upcoming, posts, roadmaps] = await Promise.all([
    getMenteeWork(clan.id, user.id),
    getMeetingsBetween(clan.id, weekStart, weekEnd),
    getUpcomingMeetings(clan.id, 1),
    getAnnouncements(clan.id, 3),
    getRoadmaps(),
  ]);
  const s = summarize(work);
  const [logCounts, feedback] = await Promise.all([
    getLogCounts(s.nextUp ? [s.nextUp.id] : []),
    s.nextUp?.bucket === "again" ? getLatestFeedback(s.nextUp.id) : Promise.resolve(null),
  ]);
  const queue = work.filter((w) => w.bucket !== "done" && w.id !== s.nextUp?.id).slice(0, 6);
  const nextMeeting = upcoming[0];
  const isNew = s.total > 0 && s.counts.todo === s.total && !work.some((w) => w.startedAt);

  // Progress on each roadmap the mentee has work from, in roadmap order.
  const journeys = roadmaps
    .map((r) => {
      const mine = work.filter((w) => w.roadmapItem?.startsWith(`${r.id}/`));
      return { id: r.id, title: r.title, total: mine.length, done: mine.filter((w) => w.bucket === "done").length };
    })
    .filter((j) => j.total > 0);

  const cards = [
    { bucket: "todo" as const, label: "Ready to work on", icon: ListTodo, hint: "Open your tasks", tone: "" },
    { bucket: "waiting" as const, label: "With your mentor", icon: Hourglass, hint: "Waiting for feedback", tone: "" },
    { bucket: "again" as const, label: "Needs another look", icon: Flag, hint: "Act on the feedback", tone: s.counts.again ? "text-late" : "" },
    { bucket: "done" as const, label: "Done", icon: CheckCircle2, hint: `${s.points} points earned`, tone: "" },
  ];

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            Keep moving forward, {user.name.split(" ")[0]}. It&apos;s {formatLongDay(todayKey)}.
          </p>
          <h1 className="mt-2 max-w-[26ch] text-[2rem] leading-[1.1] font-semibold tracking-[-0.03em] text-ink sm:text-[2.4rem]">
            {headline(work, s, week)}
          </h1>
        </div>
      </section>

      {isNew ? <Welcome clanName={clan.name} /> : null}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Your work at a glance">
        {cards.map((c) => (
          <Link
            key={c.bucket}
            href={`/tasks?show=${c.bucket}`}
            className="group flex flex-col justify-between rounded-2xl border bg-card p-4 shadow-sm transition-all hover:-translate-y-px hover:border-pine/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-pine"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-sm leading-snug font-medium text-muted-foreground">{c.label}</span>
              <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", bucketTone(c.bucket))}>
                <c.icon className="size-4" />
              </span>
            </div>
            <p className={cn("mt-2 font-heading text-3xl font-semibold tracking-tight text-ink tabular", c.tone)}>{s.counts[c.bucket]}</p>
            <span className="mt-2 flex items-center justify-between gap-2 border-t pt-2.5 text-xs font-medium text-muted-foreground transition-colors group-hover:text-pine">
              {c.hint}
              <ArrowRight className="size-4" />
            </span>
          </Link>
        ))}
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          {s.nextUp ? (
            <NextUp item={s.nextUp} logged={logCounts.get(s.nextUp.id) ?? 0} todayKey={todayKey} feedback={feedback} />
          ) : (
            <Panel bodyClassName="p-6">
              <CheckCircle2 className="size-8 text-pine" />
              <h2 className="mt-3 font-heading text-xl font-semibold text-ink">
                {s.total === 0 ? "Your first task is on its way" : "You're caught up"}
              </h2>
              <p className="mt-1.5 max-w-[52ch] text-sm text-muted-foreground">
                {s.counts.waiting > 0
                  ? "Your work is with your mentor. While you wait, look at what comes next on your roadmap."
                  : "Look at what comes next on your roadmap, so you're ready when your mentor assigns it."}
              </p>
              <Link href="/roadmaps" className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-pine hover:underline">
                Explore the roadmaps <ArrowRight className="size-4" />
              </Link>
            </Panel>
          )}

          <WeekStrip week={week} todayKey={todayKey} work={work} meetings={weekMeetings} />

          <Panel
            title="Your work queue"
            action={
              <Link href="/tasks" className="text-sm font-medium text-pine hover:underline">
                All tasks
              </Link>
            }
          >
            {queue.length === 0 ? (
              <EmptyState title={s.nextUp ? "Nothing else lined up" : "Your queue is empty"}>
                New tasks from your mentors land here with their due dates and estimates.
              </EmptyState>
            ) : (
              <ul className="divide-y">
                {queue.map((w) => (
                  <li key={w.id}>
                    <Link href={`/assignments/${w.id}`} className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-muted/60">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                        <KindIcon kind={w.kind} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-ink">{w.title}</span>
                        <span className="block text-sm text-muted-foreground">
                          {[KIND_META[w.kind].label, formatDays(w.estimateMinDays, w.estimateMaxDays)].filter(Boolean).join(", ")}
                        </span>
                      </span>
                      <StatusPill status={w.status} className="hidden sm:inline-flex" />
                      <span
                        className={cn(
                          "w-28 shrink-0 text-right text-sm tabular",
                          w.overdue ? "font-medium text-late" : "text-muted-foreground",
                        )}
                      >
                        {w.bucket === "waiting" ? "In review" : (dueLabel(w.dueDate, todayKey) ?? "No due date")}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <aside className="space-y-6">
          <Panel
            title="Your roadmap"
            action={
              <Link href="/roadmaps" className="text-sm font-medium text-pine hover:underline">
                Open
              </Link>
            }
          >
            {journeys.length === 0 ? (
              <p className="px-5 py-4 text-sm text-muted-foreground">
                Tasks your mentor assigns from a roadmap show your progress here.
              </p>
            ) : (
              <ul className="space-y-4 px-5 py-4">
                {journeys.map((j) => (
                  <li key={j.id}>
                    <Link href={`/roadmaps?r=${j.id}`} className="group block">
                      <span className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="font-medium text-ink group-hover:text-pine">{j.title}</span>
                        <span className="text-xs text-muted-foreground tabular">
                          {j.done} of {j.total} done
                        </span>
                      </span>
                      <span className="mt-2 block h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={`${j.title} progress`} aria-valuenow={j.done} aria-valuemax={j.total}>
                        <span className="block h-full rounded-full bg-pine" style={{ width: `${Math.round((j.done / j.total) * 100)}%` }} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Next session">
            {nextMeeting ? (
              <div className="space-y-2 px-5 py-4">
                <p className="font-medium text-ink">{nextMeeting.title}</p>
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CalendarDays className="size-4" /> {formatMeetingTime(nextMeeting.startsAt)}
                </p>
                {nextMeeting.location ? (
                  <p className="flex items-start gap-2 text-sm text-muted-foreground">
                    <MapPin className="mt-0.5 size-4 shrink-0" />
                    {/^https?:\/\//.test(nextMeeting.location) ? (
                      <a href={nextMeeting.location} target="_blank" rel="noreferrer" className="truncate text-pine hover:underline">
                        Join link
                      </a>
                    ) : (
                      <span>{nextMeeting.location}</span>
                    )}
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="px-5 py-4 text-sm text-muted-foreground">No session scheduled yet.</p>
            )}
          </Panel>

          {posts.length > 0 ? (
            <Panel
              title="From your mentors"
              action={
                <Link href="/announcements" className="text-sm font-medium text-pine hover:underline">
                  View all
                </Link>
              }
            >
              <ul className="divide-y">
                {posts.map((p) => (
                  <li key={p.id} className="px-5 py-3.5">
                    <p className="text-sm font-medium text-ink">{p.title}</p>
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{p.body}</p>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      {p.authorName ?? "A mentor"}, {timeAgo(p.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          <Panel title="Your support, one click away" bodyClassName="space-y-2 p-4">
            {[
              s.nextUp
                ? { href: `/assignments/${s.nextUp.id}#log`, title: "Log today's progress", hint: "Say what you did and where you got stuck." }
                : null,
              { href: "/roadmaps", title: "See your roadmap", hint: "What each step includes and how long it takes." },
              { href: "/attendance", title: "Sessions", hint: "When you meet your mentor, and your attendance." },
              { href: "/progress", title: "Your progress", hint: "Your streak, points and finished work." },
            ]
              .filter((q): q is { href: string; title: string; hint: string } => q !== null)
              .map((q) => (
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
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------ */

function WeekStrip({
  week,
  todayKey,
  work,
  meetings,
}: {
  week: string[];
  todayKey: string;
  work: MenteeWorkItem[];
  meetings: { id: string; title: string; startsAt: Date }[];
}) {
  return (
    <section aria-label="This week" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ol className="grid min-w-[720px] grid-cols-7 overflow-hidden rounded-2xl border bg-card">
        {week.map((day, i) => {
          const isToday = day === todayKey;
          const isPast = day < todayKey;
          const due = work.filter((w) => w.dueDate === day && w.bucket !== "done");
          const sessions = meetings.filter((m) => dayKey(m.startsAt) === day);
          const date = fromDayKey(day);
          return (
            <li
              key={day}
              style={{ animationDelay: `${i * 40}ms` }}
              className={cn(
                "animate-rise relative min-h-[132px] border-r p-3 last:border-r-0",
                isToday && "bg-pine-wash",
                isPast && !isToday && "bg-muted/40",
              )}
            >
              <div className="flex items-baseline justify-between">
                <span className={cn("text-xs", isToday ? "font-semibold text-pine-deep" : "text-muted-foreground")}>
                  {isToday ? "Today" : date.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })}
                </span>
                <span
                  className={cn(
                    "font-heading text-xl font-semibold tabular",
                    isToday ? "text-pine-deep" : isPast ? "text-muted-foreground/70" : "text-ink",
                  )}
                >
                  {date.getUTCDate()}
                </span>
              </div>
              <ul className="mt-2.5 space-y-1.5">
                {sessions.map((m) => (
                  <li key={m.id}>
                    <Link
                      href="/attendance"
                      className="block truncate rounded-md bg-iris px-2 py-1 text-xs font-medium text-iris-ink hover:brightness-95"
                      title={m.title}
                    >
                      {formatClock(m.startsAt)} {m.title}
                    </Link>
                  </li>
                ))}
                {due.map((w) => (
                  <li key={w.id}>
                    <Link
                      href={`/assignments/${w.id}`}
                      title={w.title}
                      className={cn(
                        "block truncate rounded-md px-2 py-1 text-xs font-medium hover:brightness-95",
                        w.overdue ? "bg-late text-white" : bucketTone(w.bucket),
                      )}
                    >
                      {w.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function NextUp({
  item,
  logged,
  todayKey,
  feedback,
}: {
  item: MenteeWorkItem;
  logged: number;
  todayKey: string;
  feedback: { body: string | null; createdAt: Date; authorName: string | null } | null;
}) {
  const due = dueLabel(item.dueDate, todayKey);
  return (
    <section className="relative overflow-hidden rounded-2xl bg-pine p-6 text-primary-foreground sm:p-7">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-primary-foreground/75">
        <span className="inline-flex items-center gap-1.5">
          <KindIcon kind={item.kind} className="size-4" /> {KIND_META[item.kind].label}
        </span>
        {due ? (
          <span className={cn(item.overdue && "rounded-full bg-white px-2 py-0.5 font-medium text-late")}>{due}</span>
        ) : null}
        {item.bucket === "again" ? (
          <span className="rounded-full bg-coral px-2 py-0.5 font-medium text-coral-ink">Needs another look</span>
        ) : null}
      </div>
      <h2 className="mt-3 max-w-[30ch] text-[1.65rem] leading-tight font-semibold tracking-[-0.02em]">{item.title}</h2>
      <p className="mt-2 text-sm text-primary-foreground/75">
        {[
          taskEstimate(item),
          `${item.points} points`,
          logged ? `progress logged on ${logged} ${logged === 1 ? "day" : "days"}` : "no progress logged yet",
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {feedback?.body ? (
        <blockquote className="mt-5 max-w-[60ch] rounded-xl bg-white/10 px-4 py-3 text-sm leading-relaxed">
          <p className="line-clamp-3">{feedback.body}</p>
          <footer className="mt-1.5 text-xs text-primary-foreground/70">
            {feedback.authorName ?? "Your mentor"}, {timeAgo(feedback.createdAt)}
          </footer>
        </blockquote>
      ) : null}
      <div className="mt-6 flex flex-wrap gap-2">
        <Link
          href={`/assignments/${item.id}`}
          className={cn(buttonVariants({ size: "lg" }), "bg-white text-pine-deep hover:bg-white/90")}
        >
          {item.bucket === "again" ? "Review feedback" : item.status === "todo" ? "Start task" : "Continue"}
        </Link>
        <Link
          href={`/assignments/${item.id}#log`}
          className={cn(buttonVariants({ size: "lg", variant: "ghost" }), "text-primary-foreground hover:bg-white/10 hover:text-white")}
        >
          Log today&apos;s progress
        </Link>
      </div>
      {/* Echo of the brand mark: steps climbing off the edge of the card. */}
      <svg viewBox="0 0 200 120" className="pointer-events-none absolute -right-6 -bottom-6 h-36 text-white/[0.07]" aria-hidden>
        <path d="M0 110h60V70h60V30h80" fill="none" stroke="currentColor" strokeWidth="22" strokeLinejoin="round" />
      </svg>
    </section>
  );
}

function Welcome({ clanName }: { clanName: string }) {
  const steps = [
    ["Open your first task", "Read the brief and what to hand in."],
    ["Log a line each day", "Mentors read these, so say where you got stuck."],
    ["Send it for review", "You'll get feedback and points once a mentor looks."],
  ];
  return (
    <section className="rounded-2xl border bg-card p-5 sm:p-6">
      <h2 className="font-heading text-lg font-semibold text-ink">Welcome to {clanName}</h2>
      <ol className="mt-3 grid gap-4 sm:grid-cols-3">
        {steps.map(([title, body], i) => (
          <li key={title} className="flex gap-3">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-pine-wash text-xs font-semibold text-pine-deep">{i + 1}</span>
            <div>
              <p className="text-sm font-medium text-ink">{title}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
