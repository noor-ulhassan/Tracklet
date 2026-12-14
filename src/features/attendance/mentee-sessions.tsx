import { CalendarDays, MapPin } from "lucide-react";
import { EmptyState, PageHeader, Panel, Stat } from "@/components/app/bits";
import { RichText } from "@/components/app/rich-text";
import { formatMeetingTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { getAttendanceHistory, getUpcomingMeetings } from "@/server/queries/shared";
import { attendanceRate, formatPercent } from "@/server/queries/stats";
import type { Viewer } from "@/server/session";
import { ATTENDANCE_LABEL, ATTENDANCE_TONE, isUrl } from "./status";

type ClanViewer = Viewer & { clan: NonNullable<Viewer["clan"]> };

export async function MenteeSessions({ viewer }: { viewer: ClanViewer }) {
  const [upcoming, history] = await Promise.all([
    getUpcomingMeetings(viewer.clan.id, 5),
    getAttendanceHistory(viewer.clan.id, viewer.user.id),
  ]);
  const rate = attendanceRate(history.map((h) => h.status));

  return (
    <div>
      <PageHeader title="Sessions" description="When your clan meets, and how you have shown up." />
      <div className="space-y-6">
        <Panel title="Next sessions">
          {upcoming.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No sessions scheduled">
              Your mentors will schedule the next one. It appears here with the time and join link.
            </EmptyState>
          ) : (
            <ul className="divide-y">
              {upcoming.map((m) => (
                <li key={m.id} className="space-y-2 px-5 py-4">
                  <p className="font-medium text-ink">{m.title}</p>
                  <p className="flex items-center gap-2 text-sm text-muted-foreground tabular">
                    <CalendarDays className="size-4 shrink-0" aria-hidden />
                    {formatMeetingTime(m.startsAt)} · {m.durationMinutes} min
                  </p>
                  {m.location ? (
                    <p className="flex items-start gap-2 text-sm text-muted-foreground">
                      <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
                      {isUrl(m.location) ? (
                        <a href={m.location} target="_blank" rel="noreferrer" className="text-pine hover:underline">
                          Join link
                        </a>
                      ) : (
                        <span>{m.location}</span>
                      )}
                    </p>
                  ) : null}
                  <RichText text={m.agenda} className="pt-1 text-sm" />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Your attendance">
          <div className="border-b p-5">
            <Stat
              label="Attendance rate"
              value={formatPercent(rate)}
              hint={rate === null ? "Shows once a mentor marks a session" : "Late counts, excused is left out"}
            />
          </div>
          {history.length === 0 ? (
            <p className="px-5 py-4 text-sm text-muted-foreground">Past sessions will be listed here.</p>
          ) : (
            <ul className="divide-y">
              {history.map((h) => (
                <li key={h.meetingId} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5">
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="truncate font-medium text-ink">{h.title}</p>
                    <p className="text-sm text-muted-foreground tabular">{formatMeetingTime(h.startsAt)}</p>
                    {h.note ? <p className="mt-0.5 text-sm text-muted-foreground">{h.note}</p> : null}
                  </div>
                  <span
                    className={cn(
                      "inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium whitespace-nowrap",
                      h.status ? ATTENDANCE_TONE[h.status] : "bg-muted text-muted-foreground",
                    )}
                  >
                    {h.status ? ATTENDANCE_LABEL[h.status] : "Not marked"}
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
