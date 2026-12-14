import Link from "next/link";
import { CalendarDays, ChevronLeft, Clock, MapPin, Users } from "lucide-react";
import { EmptyState, PageHeader, Panel } from "@/components/app/bits";
import { RichText } from "@/components/app/rich-text";
import { dateToZoned, formatMeetingTime } from "@/lib/dates";
import type { getMeetingRegister } from "@/server/queries/mentor";
import { MeetingActions } from "./meeting-actions";
import { Register } from "./register";
import { isUrl, zoneHint } from "./status";

type RegisterData = NonNullable<Awaited<ReturnType<typeof getMeetingRegister>>>;

export function MeetingRegisterPage({ data }: { data: RegisterData }) {
  const { meeting, people } = data;
  return (
    <div>
      <Link
        href="/attendance"
        className="mb-3 inline-flex items-center gap-1 rounded text-sm text-muted-foreground hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <ChevronLeft className="size-4" aria-hidden /> Attendance
      </Link>
      <PageHeader
        title={meeting.title}
        description={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5 tabular">
              <CalendarDays className="size-4" aria-hidden /> {formatMeetingTime(meeting.startsAt)}
            </span>
            <span className="inline-flex items-center gap-1.5 tabular">
              <Clock className="size-4" aria-hidden /> {meeting.durationMinutes} min
            </span>
            {meeting.location ? (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-4 shrink-0" aria-hidden />
                {isUrl(meeting.location) ? (
                  <a href={meeting.location} target="_blank" rel="noreferrer" className="text-pine hover:underline">
                    Join link
                  </a>
                ) : (
                  meeting.location
                )}
              </span>
            ) : null}
          </span>
        }
        actions={
          <MeetingActions
            clanId={meeting.clanId}
            zone={zoneHint()}
            meeting={{
              id: meeting.id,
              title: meeting.title,
              startsAt: dateToZoned(meeting.startsAt),
              durationMinutes: meeting.durationMinutes,
              location: meeting.location ?? "",
              agenda: meeting.agenda ?? "",
            }}
          />
        }
      />

      <div className="space-y-6">
        <Panel title="Register">
          {people.length === 0 ? (
            <EmptyState icon={Users} title="No mentees in this clan yet">
              Invite mentees from the Mentees page. They will be listed here to mark.
            </EmptyState>
          ) : (
            <Register
              meetingId={meeting.id}
              people={people.map((p) => ({
                id: p.id,
                name: p.name,
                email: p.email,
                image: p.image,
                status: p.status,
                note: p.note ?? "",
              }))}
            />
          )}
        </Panel>

        {meeting.agenda?.trim() ? (
          <Panel title="Agenda" bodyClassName="px-5 py-4">
            <RichText text={meeting.agenda} />
          </Panel>
        ) : null}
      </div>
    </div>
  );
}
