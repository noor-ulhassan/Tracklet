import { PageHeader } from "@/components/app/bits";
import type { Viewer } from "@/server/session";
import { getWorkspaceClans, getWorkspaceUsers } from "@/server/queries/mentor";
import { ClansPanel } from "./clans-panel";
import { PeoplePanel } from "./people-panel";

export async function Workspace({ viewer }: { viewer: Viewer }) {
  const [clans, users] = await Promise.all([getWorkspaceClans(), getWorkspaceUsers()]);

  return (
    <div>
      <PageHeader title="Workspace" description="Clans and people across the whole workspace. Only admins see this page." />
      <div className="space-y-6">
        <ClansPanel
          clans={clans.map((c) => ({
            id: c.id,
            name: c.name,
            track: c.track,
            description: c.description,
            archived: c.archivedAt !== null,
            mentors: c.mentors,
            mentees: c.mentees,
          }))}
        />
        <PeoplePanel
          viewerId={viewer.user.id}
          users={users.map((u) => ({
            id: u.id,
            name: u.name,
            email: u.email,
            image: u.image,
            isAdmin: u.role === "admin",
            clans: u.clans.map((l) => ({ role: l.role, clanName: l.clanName })),
          }))}
        />
      </div>
    </div>
  );
}
