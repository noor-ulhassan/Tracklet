import Link from "next/link";
import { Plus, Route } from "lucide-react";
import { AssignDrawer } from "@/features/tasks/assign-drawer";
import { buttonVariants } from "@/components/ui/button";
import { ROADMAPS } from "@/data/roadmaps";
import { notFound } from "next/navigation";
import { Avatar, EmptyState, KIND_META, KindIcon, Panel, Stat, StatusPill } from "@/components/app/bits";
import { dueLabel, formatDay, formatMeetingTime, formatShortDate, dayKey, timeAgo, today } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { AttendanceStatus } from "@/db/schema";
import type { Viewer } from "@/server/session";
import { getMenteeRecord } from "@/server/queries/mentor";
import { getMenteeWork, summarize } from "@/server/queries/mentee";
import { getAttendanceHistory } from "@/server/queries/shared";
import { attendanceRate, formatPercent } from "@/server/queries/stats";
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

export async function MenteeRecord({
  viewer,
  userId,
}: {
  viewer: Viewer & { clan: NonNullable<Viewer["clan"]> };
  userId: string;
}) {
  const clanId = viewer.clan.id;
  const record = await getMenteeRecord(clanId, userId);
  if (!record) notFound();
  const { user: person, membership, notes, recentLogs } = record;
  const isMentee = membership.role === "mentee";
  const firstName = person.name.split(" ")[0];

  const [work, history] = isMentee
    ? await Promise.all([getMenteeWork(clanId, userId), getAttendanceHistory(clanId, userId)])
    : [[], []];
  const s = summarize(work);
  const roadmapProgress = ROADMAPS.map((r) => {
    const items = work.filter((w) => w.roadmapItem?.startsWith(`${r.id}/`));
    return { id: r.id, title: r.title, total: items.length, done: items.filter((w) => w.bucket === "done").length, items };
  }).filter((r) => r.total > 0);
  const todayKey = today();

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
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      <Link href="/people" className="inline-block text-sm font-medium text-pine hover:underline">
        All mentees
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-4">
          <Avatar name={person.name} image={person.image} size="xl" />
          <div className="min-w-0 space-y-1.5">
            <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-ink">{person.name}</h1>
            {person.headline ? <p className="text-[0.95rem] text-muted-foreground">{person.headline}</p> : null}
            {!isMentee ? <p className="text-sm text-muted-foreground">Mentor in {viewer.clan.name}</p> : null}
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">{contact}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isMentee ? (
            <>
              <AssignDrawer menteeId={person.id} menteeName={person.name} className={buttonVariants({ variant: "outline" })}>
                <Route /> Assign from a roadmap
              </AssignDrawer>
              <AssignDrawer menteeId={person.id} menteeName={person.name} startOn="own" className={buttonVariants()}>
                <Plus /> Assign a task
              </AssignDrawer>
            </>
          ) : null}
          {isMentee || viewer.isAdmin ? <ResetLinkButton userId={person.id} clanId={clanId} name={person.name} /> : null}
        </div>
      </header>

      {isMentee ? (
        <>
          <Panel bodyClassName="grid grid-cols-2 gap-6 px-5 py-5 md:grid-cols-4">
            <Stat label="Points" value={s.points} />
            <Stat label="Tasks done" value={`${s.counts.done} of ${s.total}`} />
            <Stat
              label="Overdue"
              value={<span className={cn(s.overdue > 0 && "text-late")}>{s.overdue}</span>}
            />
            <Stat label="Attendance" value={formatPercent(attendanceRate(history.map((h) => h.status)))} />
          </Panel>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="min-w-0 space-y-6">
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
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={r.done} aria-valuemin={0} aria-valuemax={r.total}>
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

              <Panel
                title="Tasks"
                action={
                  <AssignDrawer menteeId={person.id} menteeName={person.name} startOn="own" className="text-sm font-medium text-pine hover:underline">
                    Assign a task
                  </AssignDrawer>
                }
              >
                {work.length === 0 ? (
                  <EmptyState title="No tasks yet">Tasks assigned to {firstName} will appear here.</EmptyState>
                ) : (
                  <ul className="divide-y">
                    {work.map((w) => (
                      <li key={w.id}>
                        <Link
                          href={`/assignments/${w.id}`}
                          className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-muted/60"
                        >
                          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                            <KindIcon kind={w.kind} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-ink">{w.title}</span>
                            <span className="block text-xs text-muted-foreground sm:hidden">{KIND_META[w.kind].label}</span>
                          </span>
                          <StatusPill status={w.status} className="hidden sm:inline-flex" />
                          <span
                            className={cn(
                              "shrink-0 text-right text-sm whitespace-nowrap tabular",
                              w.overdue ? "font-medium text-late" : "text-muted-foreground",
                            )}
                          >
                            {w.bucket === "done" ? "" : (dueLabel(w.dueDate, todayKey) ?? "No due date")}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>

              <Panel title="Recent progress">
                {recentLogs.length === 0 ? (
                  <p className="px-5 py-4 text-sm text-muted-foreground">
                    {firstName} hasn&apos;t logged any progress yet.
                  </p>
                ) : (
                  <ul className="divide-y">
                    {recentLogs.map((l) => (
                      <li key={l.id} className="px-5 py-3">
                        <div className="flex items-baseline justify-between gap-3">
                          <p className="min-w-0 truncate text-sm font-medium text-ink">{l.taskTitle}</p>
                          <p className="shrink-0 text-xs text-muted-foreground tabular">
                            {formatDay(l.day)}
                            {l.minutes ? ` · ${l.minutes} min` : ""}
                          </p>
                        </div>
                        {l.note ? <p className="mt-1 text-sm whitespace-pre-line text-muted-foreground">{l.note}</p> : null}
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            </div>

            <div className="min-w-0 space-y-6">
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

              <Panel title="Attendance">
                {history.length === 0 ? (
                  <p className="px-5 py-4 text-sm text-muted-foreground">No sessions have taken place yet.</p>
                ) : (
                  <ul className="divide-y">
                    {history.slice(0, 15).map((h) => {
                      const chip = ATTENDANCE_CHIP[h.status ?? "none"];
                      return (
                        <li key={h.meetingId} className="flex items-center justify-between gap-3 px-5 py-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-ink">{h.title}</p>
                            <p className="text-xs text-muted-foreground">{formatMeetingTime(h.startsAt)}</p>
                          </div>
                          <span
                            className={cn(
                              "inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-medium",
                              chip.tone,
                            )}
                          >
                            {chip.label}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Panel>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
