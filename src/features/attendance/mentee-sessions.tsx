import { CalendarPlus, Clock, MapPin, Video } from "lucide-react";
import { EmptyState, PageHeader, Panel } from "@/components/app/bits";
import { RichText } from "@/components/app/rich-text";
import { buttonVariants } from "@/components/ui/button";
import { dayKey, diffDays, formatMeetingTime, fromDayKey, today } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { getAttendanceHistory, getUpcomingMeetings } from "@/server/queries/shared";
import { attendanceRate, formatPercent } from "@/server/queries/stats";
import type { Viewer } from "@/server/session";
import { ATTENDANCE_LABEL, ATTENDANCE_ORDER, ATTENDANCE_TONE, calendarUrl, isUrl } from "./status";

type ClanViewer = Viewer & { clan: NonNullable<Viewer["clan"]> };

function inDays(startsAt: Date, todayKey: string) {
  const n = diffDays(dayKey(startsAt), todayKey);
  return n <= 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`;
}

export async function MenteeSessions({ viewer }: { viewer: ClanViewer }) {
  const [upcoming, history] = await Promise.all([
    getUpcomingMeetings(viewer.clan.id, 5),
    getAttendanceHistory(viewer.clan.id, viewer.user.id),
  ]);
  const rate = attendanceRate(history.map((h) => h.status));
  const todayKey = today();
  const tally = ATTENDANCE_ORDER.map((s) => ({ s, n: history.filter((h) => h.status === s).length }));

  return (
    <div>
      <PageHeader title="Sessions" description="When your clan meets, and how you have shown up." />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Panel title="Coming up">
          {upcoming.length === 0 ? (
            <EmptyState icon={Clock} title="No sessions scheduled">
              Your mentors will schedule the next one. It appears here with the time and join link.
            </EmptyState>
          ) : (
            <ul className="divide-y">
              {upcoming.map((m, i) => {
                const d = fromDayKey(dayKey(m.startsAt));
                return (
                  <li key={m.id} className="flex gap-4 px-5 py-5">
                    <div
                      className={cn(
                        "flex size-14 shrink-0 flex-col items-center justify-center rounded-xl border",
                        i === 0 ? "border-pine bg-pine text-primary-foreground" : "bg-muted/60 text-ink",
                      )}
                      aria-hidden
                    >
                      <span className="text-[11px] leading-none opacity-80">
                        {d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}
                      </span>
                      <span className="font-heading text-xl leading-tight font-semibold tabular">{d.getUTCDate()}</span>
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div>
                        <p className="flex flex-wrap items-center gap-2 font-medium text-ink">
                          {m.title}
                          <span className="rounded-full bg-pine-wash px-2 py-0.5 text-xs font-medium text-pine-deep">
                            {inDays(m.startsAt, todayKey)}
                          </span>
                        </p>
                        <p className="mt-0.5 text-sm text-muted-foreground tabular">
                          {formatMeetingTime(m.startsAt)}, {m.durationMinutes} min
                        </p>
                      </div>
                      {m.location && !isUrl(m.location) ? (
                        <p className="flex items-start gap-2 text-sm text-muted-foreground">
                          <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden /> {m.location}
                        </p>
                      ) : null}
                      {m.agenda ? <RichText text={m.agenda} className="text-sm" /> : null}
                      <div className="flex flex-wrap gap-2 pt-1">
                        {isUrl(m.location) ? (
                          <a href={m.location!} target="_blank" rel="noreferrer" className={buttonVariants({ size: "sm" })}>
                            <Video /> Join
                          </a>
                        ) : null}
                        <a href={calendarUrl(m)} target="_blank" rel="noreferrer" className={buttonVariants({ size: "sm", variant: "outline" })}>
                          <CalendarPlus /> Add to calendar
                        </a>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel title="Your attendance">
          <div className="space-y-4 border-b p-5">
            <div className="flex items-baseline gap-3">
              <span className="font-heading text-3xl font-semibold text-ink tabular">{formatPercent(rate)}</span>
              <span className="text-sm text-muted-foreground">
                {rate === null ? "Shows once a mentor marks a session" : "Late counts, excused is left out"}
              </span>
            </div>
            {history.some((h) => h.status) ? (
              <ul className="flex flex-wrap gap-2">
                {tally
                  .filter((t) => t.n > 0)
                  .map(({ s, n }) => (
                    <li key={s} className={cn("inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium", ATTENDANCE_TONE[s])}>
                      <span className="tabular">{n}</span> {ATTENDANCE_LABEL[s].toLowerCase()}
                    </li>
                  ))}
              </ul>
            ) : null}
          </div>
          {history.length === 0 ? (
            <p className="px-5 py-5 text-sm text-muted-foreground">Past sessions will be listed here once your clan has met.</p>
          ) : (
            <ul className="divide-y">
              {history.map((h) => (
                <li key={h.meetingId} className="flex items-center gap-3 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{h.title}</p>
                    <p className="text-xs text-muted-foreground tabular">{formatMeetingTime(h.startsAt)}</p>
                    {h.note ? <p className="mt-0.5 text-xs text-muted-foreground">{h.note}</p> : null}
                  </div>
                  <span
                    className={cn(
                      "inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium whitespace-nowrap",
                      h.status ? ATTENDANCE_TONE[h.status] : "bg-muted text-muted-foreground",
                    )}
                  >
                    {h.status ? ATTENDANCE_LABEL[h.status] : "Pending"}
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
