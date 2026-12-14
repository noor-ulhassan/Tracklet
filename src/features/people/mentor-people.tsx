import { Users } from "lucide-react";
import { Avatar, EmptyState, PageHeader, Panel } from "@/components/app/bits";
import { timeAgo } from "@/lib/dates";
import type { Viewer } from "@/server/session";
import { getClanMembers, getMenteeRoster, getPendingInvites } from "@/server/queries/mentor";
import { formatPercent, standingOf } from "@/server/queries/stats";
import { AddPeopleDialog } from "./add-people";
import { MemberMenu } from "./member-menu";
import { PendingInviteList } from "./pending-invites";
import { Roster, type RosterItem } from "./roster";

export async function MentorPeople({ viewer }: { viewer: Viewer & { clan: NonNullable<Viewer["clan"]> } }) {
  const clanId = viewer.clan.id;
  const [roster, members, invites] = await Promise.all([
    getMenteeRoster(clanId),
    getClanMembers(clanId),
    getPendingInvites(clanId),
  ]);

  const rows: RosterItem[] = roster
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
      lastActive: m.lastActiveAt ? timeAgo(m.lastActiveAt) : "No activity yet",
    }));

  const mentors = members.filter((m) => m.role === "mentor");
  const add = <AddPeopleDialog clanId={clanId} />;

  return (
    <div>
      <PageHeader
        title="Mentees"
        description={`Everyone learning in ${viewer.clan.name}, with the people who are behind listed first.`}
        actions={add}
      />

      <div className="space-y-6">
        <Panel>
          {rows.length === 0 ? (
            <EmptyState icon={Users} title="No mentees yet" action={<AddPeopleDialog clanId={clanId} />}>
              Add mentees by email. They show up here with their tasks, attendance and last activity.
            </EmptyState>
          ) : (
            <Roster rows={rows} />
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
