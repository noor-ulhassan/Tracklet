import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EmptyState, KindIcon, PageHeader, Panel, Stat } from "@/components/app/bits";
import { ActivityGrid } from "@/features/mentee/activity-grid";
import { addDays, dayKey, formatDay, formatMeetingTime, formatShortDate, fromDayKey, today, weekOf } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { getActivityDays, getMenteeWork, streakFrom, summarize } from "@/server/queries/mentee";
import { getAttendanceHistory } from "@/server/queries/shared";
import { attendanceRate, formatPercent } from "@/server/queries/stats";
import { requireClan } from "@/server/session";

export const metadata: Metadata = { title: "My progress" };

const WEEKS = 16;
const MARK_LABEL = { present: "Present", late: "Late", excused: "Excused", absent: "Absent" } as const;
const MARK_TONE = {
  present: "bg-mint text-mint-ink",
  late: "bg-butter text-butter-ink",
  excused: "bg-iris text-iris-ink",
  absent: "bg-coral text-coral-ink",
} as const;

export default async function ProgressPage() {
  const viewer = await requireClan();
  if (viewer.clan.role === "mentor") redirect("/people");
  const { clan, user } = viewer;

  const [work, activity, history] = await Promise.all([
    getMenteeWork(clan.id, user.id),
    getActivityDays(clan.id, user.id, WEEKS),
    getAttendanceHistory(clan.id, user.id),
  ]);
  const s = summarize(work);
  const done = work.filter((w) => w.bucket === "done");
  const dated = done.filter((w) => w.dueDate && w.submittedAt);
  const onTime = dated.filter((w) => dayKey(w.submittedAt!) <= w.dueDate!).length;
  const rate = attendanceRate(history.map((h) => h.status));
  const streak = streakFrom(activity.days);

  // Grid: WEEKS columns of Monday-first weeks ending with the current one.
  const todayKey = today();
  const firstMonday = addDays(weekOf(todayKey)[0], -(WEEKS - 1) * 7);
  const weeks = Array.from({ length: WEEKS }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = addDays(firstMonday, w * 7 + d);
      return { day, label: formatDay(day), count: activity.days.get(day) ?? 0, future: day > todayKey };
    }),
  );
  const monthLabels: { index: number; label: string }[] = [];
  weeks.forEach((week, i) => {
    const month = fromDayKey(week[0].day).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });
    const prev = i > 0 ? fromDayKey(weeks[i - 1][0].day).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }) : null;
    // Skip a label that would collide with the previous one (narrow columns).
    const last = monthLabels[monthLabels.length - 1];
    if (month !== prev && (!last || i - last.index >= 3)) monthLabels.push({ index: i, label: month });
  });

  return (
    <div className="space-y-6">
      <PageHeader title="My progress" description={`How your work in ${clan.name} is adding up.`} />

      <section className="grid grid-cols-2 gap-x-6 gap-y-5 rounded-2xl border bg-card px-6 py-5 md:grid-cols-4">
        <Stat label="Points earned" value={s.points} />
        <Stat label="Tasks done" value={`${s.counts.done} of ${s.total}`} hint={s.overdue ? `${s.overdue} overdue` : "Nothing overdue"} />
        <Stat
          label="Sent on time"
          value={dated.length ? formatPercent(onTime / dated.length) : "–"}
          hint={dated.length ? `${onTime} of ${dated.length} with a due date` : "Shows once a task is complete"}
        />
        <Stat label="Attendance" value={formatPercent(rate)} hint="Late counts as present" />
      </section>

      <Panel title="Activity" action={<span className="text-sm text-muted-foreground">{streak ? `${streak}-day streak` : "Log today to start a streak"}</span>} bodyClassName="px-5 py-5">
        <ActivityGrid weeks={weeks} monthLabels={monthLabels} />
        <p className="mt-3 text-xs text-muted-foreground">Counts progress entries, submissions and messages on your tasks.</p>
      </Panel>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Completed">
          {done.length === 0 ? (
            <EmptyState title="Nothing completed yet">
              When a mentor approves your work it moves here with the points you earned.
            </EmptyState>
          ) : (
            <ul className="divide-y">
              {done.map((w) => (
                <li key={w.id}>
                  <Link href={`/assignments/${w.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-muted/60">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-butter text-butter-ink">
                      <KindIcon kind={w.kind} className="size-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">{w.title}</span>
                      <span className="block text-xs text-muted-foreground">
                        {w.completedAt ? `Completed ${formatShortDate(dayKey(w.completedAt))}` : "Completed"}
                      </span>
                    </span>
                    <span className="text-sm font-medium text-ink tabular">+{w.pointsAwarded ?? 0}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Sessions"
          action={
            <Link href="/attendance" className="text-sm font-medium text-pine hover:underline">
              All sessions
            </Link>
          }
        >
          {history.length === 0 ? (
            <EmptyState title="No sessions yet">Your attendance shows up here after each session.</EmptyState>
          ) : (
            <ul className="divide-y">
              {history.slice(0, 8).map((h) => (
                <li key={h.meetingId} className="flex items-center gap-3 px-5 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">{h.title}</span>
                    <span className="block text-xs text-muted-foreground">{formatMeetingTime(h.startsAt)}</span>
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-xs font-medium",
                      h.status ? MARK_TONE[h.status] : "bg-muted text-muted-foreground",
                    )}
                  >
                    {h.status ? MARK_LABEL[h.status] : "Pending"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
