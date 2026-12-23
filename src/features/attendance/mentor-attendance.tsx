import Link from "next/link";
import { CalendarDays, CalendarPlus, MapPin } from "lucide-react";
import { EmptyState, PageHeader, Panel, Stat } from "@/components/app/bits";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatMeetingTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { getClanAttendanceRate, getMeetingsWithTally, type MeetingRow } from "@/server/queries/mentor";
import { formatPercent } from "@/server/queries/stats";
import type { Viewer } from "@/server/session";
import { MeetingDialog } from "./meeting-form";
import { ATTENDANCE_LABEL, ATTENDANCE_ORDER, ATTENDANCE_TONE, canTakeAttendance, isUrl, zoneHint } from "./status";

type ClanViewer = Viewer & { clan: NonNullable<Viewer["clan"]> };

/** Upcoming includes a session that started under 3 hours ago, so a live one stays on top. */
function splitMeetings(meetings: MeetingRow[]) {
  const now = Date.now();
  const liveFrom = now - 3 * 60 * 60 * 1000;
  return {
    upcoming: meetings.filter((m) => m.startsAt.getTime() >= liveFrom).reverse(),
    past: meetings.filter((m) => m.startsAt.getTime() < liveFrom),
    held: meetings.filter((m) => m.startsAt.getTime() < now),
  };
}

export async function MentorAttendance({ viewer }: { viewer: ClanViewer }) {
  const clanId = viewer.clan.id;
  const [meetings, rate] = await Promise.all([getMeetingsWithTally(clanId), getClanAttendanceRate(clanId)]);
  const zone = zoneHint();

  const { upcoming, past, held } = splitMeetings(meetings);
  const toTake = held.filter((m) => m.marked === 0).length;

  const schedule = (
    <MeetingDialog
      clanId={clanId}
      zone={zone}
      trigger={
        <Button>
          <CalendarPlus /> Schedule session
        </Button>
      }
    />
  );

  return (
    <div>
      <PageHeader
        title="Attendance"
        description="Schedule sessions and mark who came."
        actions={meetings.length > 0 ? schedule : null}
      />

      {meetings.length === 0 ? (
        <Panel>
          <EmptyState icon={CalendarDays} title="No sessions yet" action={schedule}>
            Schedule your first session. Your mentees see it right away, and you mark who came here.
          </EmptyState>
        </Panel>
      ) : (
        <div className="space-y-6">
          <Panel bodyClassName="grid grid-cols-3 gap-4 p-5">
            <Stat label="Sessions held" value={held.length} />
            <Stat label="Average attendance" value={formatPercent(rate)} hint="Late counts, excused is left out" />
            <Stat
              label="Not marked yet"
              value={toTake}
              hint={toTake === 0 ? "All caught up" : "Sessions with nobody marked"}
            />
          </Panel>

          {upcoming.length > 0 ? (
            <Panel title="Upcoming">
              <ul className="divide-y">
                {upcoming.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                    <div className="min-w-0 flex-1 basis-56">
                      <Link href={`/attendance/${m.id}`} className="font-medium text-ink hover:underline">
                        {m.title}
                      </Link>
                      <p className="mt-0.5 text-sm text-muted-foreground tabular">
                        {formatMeetingTime(m.startsAt)} · {m.durationMinutes} min
                      </p>
                      <Location value={m.location} />
                    </div>
                    <Link
                      href={`/attendance/${m.id}`}
                      className={buttonVariants({ variant: canTakeAttendance(m.startsAt) ? "default" : "outline", size: "sm" })}
                    >
                      {canTakeAttendance(m.startsAt) ? "Take attendance" : "Open"}
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          <Panel title="Past sessions">
            {past.length === 0 ? (
              <p className="px-5 py-4 text-sm text-muted-foreground">Sessions move here once they are over.</p>
            ) : (
              <ul className="divide-y">
                {past.map((m) => (
                  <PastRow key={m.id} m={m} />
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}

function Location({ value }: { value: string | null }) {
  if (!value) return null;
  return (
    <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
      <MapPin className="size-3.5 shrink-0" aria-hidden />
      {isUrl(value) ? (
        <a href={value} target="_blank" rel="noreferrer" className="truncate text-pine hover:underline">
          Join link
        </a>
      ) : (
        <span className="truncate">{value}</span>
      )}
    </p>
  );
}

function PastRow({ m }: { m: MeetingRow }) {
  return (
    <li>
      <Link
        href={`/attendance/${m.id}`}
        className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 transition-colors hover:bg-muted/60"
      >
        <span className="min-w-0 flex-1 basis-56">
          <span className="block truncate font-medium text-ink">{m.title}</span>
          <span className="block text-sm text-muted-foreground tabular">{formatMeetingTime(m.startsAt)}</span>
        </span>
        {m.marked === 0 ? (
          <span className="inline-flex h-6 items-center rounded-full bg-coral px-2.5 text-xs font-medium text-coral-ink">
            Not marked yet
          </span>
        ) : (
          <span className="flex flex-wrap gap-1.5">
            {ATTENDANCE_ORDER.filter((s) => m.tally[s] > 0).map((s) => (
              <span
                key={s}
                className={cn("inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-xs font-medium", ATTENDANCE_TONE[s])}
              >
                <span className="tabular">{m.tally[s]}</span> {ATTENDANCE_LABEL[s].toLowerCase()}
              </span>
            ))}
          </span>
        )}
      </Link>
    </li>
  );
}
