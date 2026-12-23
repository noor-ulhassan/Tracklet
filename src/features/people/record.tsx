import Link from "next/link";
import { ClipboardCheck, Plus } from "lucide-react";
import { AssignDrawer } from "@/features/tasks/assign-drawer";
import { buttonVariants } from "@/components/ui/button";
import { getRoadmaps } from "@/server/queries/roadmaps";
import { notFound } from "next/navigation";
import { Avatar, EmptyState, KIND_META, KindIcon, Panel, StatusPill } from "@/components/app/bits";
import { dueLabel, formatDay, formatMeetingTime, formatShortDate, dayKey, timeAgo, today } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { AttendanceStatus } from "@/db/schema";
import type { Viewer } from "@/server/session";
import { getMenteeRecord } from "@/server/queries/mentor";
import { getMenteeWork, summarize } from "@/server/queries/mentee";
import { getAttendanceHistory } from "@/server/queries/shared";
import { BUCKET_LABEL, attendanceRate, formatPercent, standingOf, type Bucket } from "@/server/queries/stats";
import { ResetLinkButton } from "./copy-link";
import { PrivateNotes } from "./notes";

const ATTENDANCE_CHIP: Record<AttendanceStatus | "none", { label: string; tone: string }> = {
  present: { label: "Present", tone: "bg-mint text-mint-ink" },
  late: { label: "Late", tone: "bg-butter text-butter-ink" },
  excused: { label: "Excused", tone: "bg-iris text-iris-ink" },
  absent: { label: "Absent", tone: "bg-coral text-coral-ink" },
  none: { label: "Not marked", tone: "bg-muted text-muted-foreground" },
};

function linkedinUrl(value: string) {
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "work", label: "Work" },
  { id: "progress", label: "Daily progress" },
  { id: "notes", label: "Notes" },
  { id: "attendance", label: "Attendance" },
] as const;
type Section = (typeof SECTIONS)[number]["id"];

const WORK_FILTERS: { id: "all" | Bucket; label: string }[] = [
  { id: "all", label: "All" },
  { id: "todo", label: BUCKET_LABEL.todo },
  { id: "waiting", label: BUCKET_LABEL.waiting },
  { id: "again", label: BUCKET_LABEL.again },
  { id: "done", label: BUCKET_LABEL.done },
];

const STANDING_TONE = {
  good: "bg-mint text-mint-ink",
  warn: "bg-butter text-butter-ink",
  bad: "bg-coral text-coral-ink",
} as const;

export async function MenteeRecord({
  viewer,
  userId,
  tab,
  show,
}: {
  viewer: Viewer & { clan: NonNullable<Viewer["clan"]> };
  userId: string;
  tab?: string;
  show?: string;
}) {
  const clanId = viewer.clan.id;
  const [record, allWork, allHistory, roadmaps] = await Promise.all([
    getMenteeRecord(clanId, userId),
    getMenteeWork(clanId, userId),
    getAttendanceHistory(clanId, userId),
    getRoadmaps(),
  ]);
  if (!record) notFound();
  const { user: person, membership, notes, recentLogs } = record;
  const isMentee = membership.role === "mentee";
  const firstName = person.name.split(" ")[0];
  const work = isMentee ? allWork : [];
  const history = isMentee ? allHistory : [];
  const s = summarize(work);
  const roadmapProgress = roadmaps.map((r) => {
    const items = work.filter((w) => w.roadmapItem?.startsWith(`${r.id}/`));
    return { id: r.id, title: r.title, total: items.length, done: items.filter((w) => w.bucket === "done").length, items };
  }).filter((r) => r.total > 0);
  const todayKey = today();
  const section: Section = SECTIONS.some((x) => x.id === tab) ? (tab as Section) : "overview";
  const filter = WORK_FILTERS.find((f) => f.id === show)?.id ?? "all";
  const shownWork = filter === "all" ? work : work.filter((w) => w.bucket === filter);
  const standing = standingOf(s.overdue);
  const rate = attendanceRate(history.map((h) => h.status));
  const base = `/people/${person.id}`;
  const attention = [
    ...work.filter((w) => w.bucket === "waiting").map((w) => ({ w, why: "Sent in, waiting on your review", tone: "bg-pine-wash text-pine-deep", action: "Review" })),
    ...work.filter((w) => w.overdue).map((w) => ({ w, why: dueLabel(w.dueDate, todayKey) ?? "Overdue", tone: "bg-coral text-coral-ink", action: "Open" })),
    ...work.filter((w) => w.bucket === "again" && !w.overdue).map((w) => ({ w, why: "Sent back, waiting on them", tone: "bg-butter text-butter-ink", action: "Open" })),
  ];

  const contact: React.ReactNode[] = [
    <a key="email" href={`mailto:${person.email}`} className="text-pine hover:underline">
      {person.email}
    </a>,
    person.phone ? <span key="phone">{person.phone}</span> : null,
    person.city ? <span key="city">{person.city}</span> : null,
    person.github ? (
      <a key="gh" href={`https://github.com/${person.github}`} target="_blank" rel="noreferrer" className="text-pine hover:underline">
        GitHub: {person.github}
      </a>
    ) : null,
    person.linkedin ? (
      <a key="li" href={linkedinUrl(person.linkedin)} target="_blank" rel="noreferrer" className="text-pine hover:underline">
        LinkedIn
      </a>
    ) : null,
    <span key="joined">Joined {formatShortDate(dayKey(membership.joinedAt))}</span>,
    recentLogs[0] ? <span key="last">Last logged {formatDay(recentLogs[0].day)}</span> : null,
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      <Link href="/people" className="inline-block text-sm font-medium text-pine hover:underline">
        All mentees
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 basis-80 items-start gap-4">
          <Avatar name={person.name} image={person.image} size="xl" />
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-heading text-[1.85rem] leading-tight font-semibold tracking-[-0.02em] text-ink">{person.name}</h1>
              {isMentee ? (
                <span className={cn("inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium", STANDING_TONE[standing.tone])}>
                  {standing.label}
                </span>
              ) : null}
            </div>
            {person.headline ? <p className="text-[0.95rem] text-muted-foreground">{person.headline}</p> : null}
            {!isMentee ? <p className="text-sm text-muted-foreground">Mentor in {viewer.clan.name}</p> : null}
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">{contact}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isMentee ? (
            <>
              {s.counts.waiting > 0 ? (
                <Link href={`/reviews?open=${work.find((w) => w.bucket === "waiting")?.id}`} className={buttonVariants({ variant: "outline" })}>
                  <ClipboardCheck /> Review work
                </Link>
              ) : null}
              <AssignDrawer menteeId={person.id} menteeName={person.name} className={buttonVariants()}>
                <Plus /> Assign work
              </AssignDrawer>
            </>
          ) : null}
          {isMentee || viewer.isAdmin ? <ResetLinkButton userId={person.id} clanId={clanId} name={person.name} /> : null}
        </div>
      </header>

      {isMentee ? (
        <>
          <nav aria-label="Mentee profile sections" className="flex gap-1 overflow-x-auto rounded-2xl border bg-card p-1.5 [scrollbar-width:none]">
            {SECTIONS.map((x) => (
              <Link
                key={x.id}
                href={x.id === "overview" ? base : `${base}?tab=${x.id}`}
                scroll={false}
                aria-current={section === x.id ? "page" : undefined}
                className={cn(
                  "rounded-xl px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
                  section === x.id ? "bg-pine text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-ink",
                )}
              >
                {x.label}
                {x.id === "work" ? <span className="ml-1.5 tabular opacity-75">{s.total}</span> : null}
              </Link>
            ))}
          </nav>

          {section === "overview" ? (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Metric label="Tasks done" value={`${s.counts.done} of ${s.total}`} bar={s.total ? s.counts.done / s.total : 0} />
                <Metric label="Waiting on you" value={s.counts.waiting} tone={s.counts.waiting ? "text-pine" : undefined} />
                <Metric label="Overdue" value={s.overdue} tone={s.overdue ? "text-late" : undefined} />
                <Metric label="Attendance" value={formatPercent(rate)} hint={`${s.points} points earned`} />
              </div>

              <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
                <div className="min-w-0 space-y-6">
                  <Panel title="Needs your attention">
                    {attention.length === 0 ? (
                      <p className="px-5 py-6 text-sm text-muted-foreground">
                        {s.total === 0 ? `${firstName} has no tasks yet. Assign one to get them started.` : `Nothing needs you right now. ${firstName} is on track.`}
                      </p>
                    ) : (
                      <ul className="divide-y">
                        {attention.slice(0, 6).map(({ w, why, tone, action }) => (
                          <li key={`${w.id}-${action}`} className="flex items-center gap-3 px-5 py-3">
                            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                              <KindIcon kind={w.kind} />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-ink">{w.title}</p>
                              <span className={cn("mt-1 inline-flex h-5 items-center rounded-full px-2 text-xs font-medium", tone)}>{why}</span>
                            </div>
                            <Link href={action === "Review" ? `/reviews?open=${w.id}` : `/assignments/${w.id}`} className={buttonVariants({ size: "sm", variant: action === "Review" ? "default" : "outline" })}>
                              {action}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Panel>

                  {roadmapProgress.length > 0 ? (
                    <Panel title="Roadmap progress">
                      <ul className="divide-y">
                        {roadmapProgress.map((r) => (
                          <li key={r.id} className="px-5 py-4">
                            <div className="flex items-baseline justify-between gap-3">
                              <p className="font-medium text-ink">{r.title}</p>
                              <p className="text-sm text-muted-foreground tabular">
                                {r.done} of {r.total} assigned done
                              </p>
                            </div>
                            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={r.done} aria-valuemin={0} aria-valuemax={r.total} aria-label={`${r.title} progress`}>
                              <div className="h-full rounded-full bg-pine" style={{ width: `${(r.done / r.total) * 100}%` }} />
                            </div>
                            <p className="mt-2 text-xs text-muted-foreground">
                              {r.items.map((i) => i.title).slice(0, 3).join(", ")}
                              {r.items.length > 3 ? ` and ${r.items.length - 3} more` : ""}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </Panel>
                  ) : null}
                </div>

                <div className="min-w-0 space-y-6">
                  <Panel
                    title="Latest progress"
                    action={
                      recentLogs.length > 0 ? (
                        <Link href={`${base}?tab=progress`} scroll={false} className="text-sm font-medium text-pine hover:underline">
                          See all
                        </Link>
                      ) : undefined
                    }
                  >
                    <LogList logs={recentLogs.slice(0, 4)} firstName={firstName} />
                  </Panel>
                  <Panel
                    title="Latest note"
                    action={
                      <Link href={`${base}?tab=notes`} scroll={false} className="text-sm font-medium text-pine hover:underline">
                        {notes.length ? "All notes" : "Add a note"}
                      </Link>
                    }
                  >
                    {notes[0] ? (
                      <div className="px-5 py-4">
                        <p className="line-clamp-4 text-sm whitespace-pre-line text-ink/90">{notes[0].body}</p>
                        <p className="mt-2 text-xs text-muted-foreground">
                          {notes[0].authorName ?? "A former mentor"}, {timeAgo(notes[0].createdAt)}
                        </p>
                      </div>
                    ) : (
                      <p className="px-5 py-4 text-sm text-muted-foreground">Only mentors see notes. Keep track of 1:1s and what you agreed.</p>
                    )}
                  </Panel>
                </div>
              </div>
            </>
          ) : null}

          {section === "work" ? (
            <Panel>
              <nav aria-label="Filter tasks" className="flex flex-wrap gap-2 border-b px-5 py-3">
                {WORK_FILTERS.map((f) => {
                  const n = f.id === "all" ? s.total : s.counts[f.id];
                  const on = f.id === filter;
                  return (
                    <Link
                      key={f.id}
                      href={f.id === "all" ? `${base}?tab=work` : `${base}?tab=work&show=${f.id}`}
                      scroll={false}
                      aria-current={on ? "page" : undefined}
                      className={cn(
                        "inline-flex h-8 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors",
                        on ? "border-pine bg-pine text-primary-foreground" : "bg-card text-muted-foreground hover:border-pine/40 hover:text-pine",
                      )}
                    >
                      {f.label}
                      <span className={cn("text-xs tabular", on ? "opacity-80" : "")}>{n}</span>
                    </Link>
                  );
                })}
              </nav>
              {shownWork.length === 0 ? (
                <EmptyState title={work.length === 0 ? "No tasks yet" : "Nothing here"}>
                  {work.length === 0 ? `Tasks assigned to ${firstName} will appear here.` : "Nothing matches this filter. Pick another one above."}
                </EmptyState>
              ) : (
                <ul className="divide-y">
                  {shownWork.map((w) => (
                    <li key={w.id}>
                      <Link href={`/assignments/${w.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-muted/60">
                        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                          <KindIcon kind={w.kind} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-ink">{w.title}</span>
                          <span className="block text-xs text-muted-foreground">
                            {KIND_META[w.kind].label}
                            {w.pointsAwarded != null ? `, ${w.pointsAwarded} points` : ""}
                          </span>
                        </span>
                        <StatusPill status={w.status} className="hidden sm:inline-flex" />
                        <span className={cn("w-28 shrink-0 text-right text-sm whitespace-nowrap tabular", w.overdue ? "font-medium text-late" : "text-muted-foreground")}>
                          {w.bucket === "done" ? "" : (dueLabel(w.dueDate, todayKey) ?? "No due date")}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          ) : null}

          {section === "progress" ? (
            <Panel title="Daily progress" action={<span className="text-sm text-muted-foreground">Last 20 entries</span>}>
              <LogList logs={recentLogs} firstName={firstName} />
            </Panel>
          ) : null}

          {section === "notes" ? (
            <div className="max-w-2xl">
              <PrivateNotes
                clanId={clanId}
                menteeId={person.id}
                firstName={firstName}
                notes={notes.map((n) => ({
                  id: n.id,
                  body: n.body,
                  author: n.authorName ?? "A former mentor",
                  when: timeAgo(n.createdAt),
                  canDelete: n.authorId === viewer.user.id || viewer.isAdmin,
                }))}
              />
            </div>
          ) : null}

          {section === "attendance" ? (
            <Panel title="Attendance" action={<span className="text-sm text-muted-foreground">{formatPercent(rate)} attended</span>}>
              {history.length === 0 ? (
                <p className="px-5 py-4 text-sm text-muted-foreground">No sessions have taken place yet.</p>
              ) : (
                <ul className="divide-y">
                  {history.map((h) => {
                    const chip = ATTENDANCE_CHIP[h.status ?? "none"];
                    return (
                      <li key={h.meetingId} className="flex items-center justify-between gap-3 px-5 py-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink">{h.title}</p>
                          <p className="text-xs text-muted-foreground">{formatMeetingTime(h.startsAt)}</p>
                        </div>
                        <span className={cn("inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-medium", chip.tone)}>{chip.label}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function Metric({ label, value, tone, hint, bar }: { label: string; value: React.ReactNode; tone?: string; hint?: string; bar?: number }) {
  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={cn("mt-1.5 font-heading text-[1.75rem] leading-none font-semibold text-ink tabular", tone)}>{value}</p>
      {bar !== undefined ? (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-pine" style={{ width: `${Math.round(bar * 100)}%` }} />
        </div>
      ) : hint ? (
        <p className="mt-2 text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

function LogList({
  logs,
  firstName,
}: {
  logs: { id: string; day: string; note: string; minutes: number | null; taskTitle: string; assignmentId: string }[];
  firstName: string;
}) {
  if (logs.length === 0) return <p className="px-5 py-4 text-sm text-muted-foreground">{firstName} hasn&apos;t logged any progress yet.</p>;
  return (
    <ul className="divide-y">
      {logs.map((l) => (
        <li key={l.id} className="px-5 py-3">
          <div className="flex items-baseline justify-between gap-3">
            <Link href={`/assignments/${l.assignmentId}`} className="min-w-0 truncate text-sm font-medium text-ink hover:text-pine">
              {l.taskTitle}
            </Link>
            <p className="shrink-0 text-xs text-muted-foreground tabular">
              {formatDay(l.day)}
              {l.minutes ? `, ${l.minutes} min` : ""}
            </p>
          </div>
          {l.note ? <p className="mt-1 line-clamp-3 text-sm whitespace-pre-line text-muted-foreground">{l.note}</p> : null}
        </li>
      ))}
    </ul>
  );
}
