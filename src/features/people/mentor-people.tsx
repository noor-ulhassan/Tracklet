import { Users } from "lucide-react";
import { Avatar, EmptyState, PageHeader, Panel } from "@/components/app/bits";
import { timeAgo } from "@/lib/dates";
import type { Viewer } from "@/server/session";
import { getClanMembers, getMenteeRoster, getPendingInvites } from "@/server/queries/mentor";
import { formatPercent, standingOf } from "@/server/queries/stats";
import { AddPeopleDialog } from "./add-people";
import { MemberMenu } from "./member-menu";
import { PendingInviteList } from "./pending-invites";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { MenteeCards } from "./mentee-cards";

/** Request-time cutoff; server components render once per request. */
const msAgo = (ms: number) => Date.now() - ms;

export async function MentorPeople({
  viewer,
  filter,
}: {
  viewer: Viewer & { clan: NonNullable<Viewer["clan"]> };
  filter?: string;
}) {
  const clanId = viewer.clan.id;
  const [roster, members, invites] = await Promise.all([
    getMenteeRoster(clanId),
    getClanMembers(clanId),
    getPendingInvites(clanId),
  ]);

  const quietCutoff = msAgo(5 * 86_400_000);
  const all = roster
    .slice()
    .sort((a, b) => b.overdue - a.overdue || a.name.localeCompare(b.name))
    .map((m) => ({
      id: m.id,
      membershipId: m.membershipId,
      name: m.name,
      email: m.email,
      image: m.image,
      standing: standingOf(m.overdue),
      open: m.counts.todo + m.counts.again,
      waiting: m.counts.waiting,
      done: m.counts.done,
      total: m.total,
      points: m.points,
      attendance: formatPercent(m.attendance),
      lastActive: m.lastActiveAt ? `Active ${timeAgo(m.lastActiveAt)}` : "No activity yet",
      overdue: m.overdue,
      quiet: m.overdue === 0 && (!m.lastActiveAt || m.lastActiveAt.getTime() < quietCutoff),
    }));

  const FILTERS = [
    { id: "all", label: "Everyone", test: () => true },
    { id: "attention", label: "Needs attention", test: (r: (typeof all)[number]) => r.overdue > 0 || r.quiet },
    { id: "review", label: "To review", test: (r: (typeof all)[number]) => r.waiting > 0 },
    { id: "no_tasks", label: "No tasks yet", test: (r: (typeof all)[number]) => r.total === 0 },
  ];
  const active = FILTERS.find((f) => f.id === filter) ?? FILTERS[0];
  const rows = all.filter(active.test);

  const mentors = members.filter((m) => m.role === "mentor");
  const add = <AddPeopleDialog clanId={clanId} />;

  return (
    <div>
      <PageHeader
        title="Mentees"
        description={`Everyone learning in ${viewer.clan.name}. Open a mentee to see their full progress.`}
        actions={add}
      />

      <div className="space-y-6">
        <Panel>
          {rows.length === 0 ? (
            <EmptyState icon={Users} title="No mentees yet" action={<AddPeopleDialog clanId={clanId} />}>
              Add mentees by email. They show up here with their tasks, attendance and last activity.
            </EmptyState>
          ) : (
            <>
              <nav className="flex flex-wrap gap-2 border-b px-5 py-3" aria-label="Filter mentees">
                {FILTERS.map((f) => {
                  const n = all.filter(f.test).length;
                  const on = f.id === active.id;
                  return (
                    <Link
                      key={f.id}
                      href={f.id === "all" ? "/people" : `/people?filter=${f.id}`}
                      aria-current={on ? "page" : undefined}
                      className={cn(
                        "inline-flex h-8 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors",
                        on ? "border-pine bg-pine text-white" : "bg-card text-muted-foreground hover:border-pine/40 hover:text-pine",
                      )}
                    >
                      {f.label}
                      <span className={cn("text-xs tabular", on ? "text-white/80" : "text-muted-foreground")}>{n}</span>
                    </Link>
                  );
                })}
              </nav>
              {rows.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-muted-foreground">Nobody matches this filter right now.</p>
              ) : (
                <div className="p-5">
                  <MenteeCards rows={rows} />
                </div>
              )}
            </>
          )}
        </Panel>

        <Panel title="Mentors">
          <ul className="divide-y">
            {mentors.map((m) => (
              <li key={m.id} className="flex items-center gap-3 px-5 py-3">
                <Avatar name={m.name} image={m.image} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-ink">
                    {m.name}
                    {m.id === viewer.user.id ? <span className="font-normal text-muted-foreground"> (you)</span> : null}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">{m.email}</p>
                </div>
                {m.id === viewer.user.id ? null : (
                  <MemberMenu membershipId={m.membershipId} name={m.name} role="mentor" />
                )}
              </li>
            ))}
            {mentors.length === 0 ? (
              <li className="px-5 py-4 text-sm text-muted-foreground">
                No mentors have joined this clan yet. Admins can still manage it from the workspace.
              </li>
            ) : null}
          </ul>
        </Panel>

        {invites.length > 0 ? (
          <Panel title="Pending invites">
            <PendingInviteList
              invites={invites.map((i) => ({
                id: i.id,
                email: i.email,
                role: i.role,
                token: i.token,
                sent: timeAgo(i.createdAt),
              }))}
            />
          </Panel>
        ) : null}
      </div>
    </div>
  );
}
