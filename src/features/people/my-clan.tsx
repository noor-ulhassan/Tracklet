import { Avatar, PageHeader, Panel } from "@/components/app/bits";
import { RichText } from "@/components/app/rich-text";
import type { Viewer } from "@/server/session";
import { getClanInfo } from "@/server/queries/people";
import { getClanMembers } from "@/server/queries/mentor";

export async function MyClan({ viewer }: { viewer: Viewer & { clan: NonNullable<Viewer["clan"]> } }) {
  const [info, everyone] = await Promise.all([getClanInfo(viewer.clan.id), getClanMembers(viewer.clan.id)]);
  // Mentees don't see anyone's email address, mentors' included.
  const members = everyone.map((m) => ({ id: m.id, role: m.role, name: m.name, image: m.image, headline: m.headline, github: m.github }));
  const mentors = members.filter((m) => m.role === "mentor");
  const mentees = members.filter((m) => m.role === "mentee");

  return (
    <div>
      <PageHeader
        title={info?.name ?? viewer.clan.name}
        description={info?.track ? `Track: ${info.track}` : undefined}
      />

      <div className="space-y-6">
        {info?.description ? (
          <Panel title="About this clan">
            <RichText text={info.description} className="px-5 py-4" />
          </Panel>
        ) : null}

        <Panel title="Your mentors">
          {mentors.length === 0 ? (
            <p className="px-5 py-4 text-sm text-muted-foreground">No mentors have joined this clan yet.</p>
          ) : (
            <ul className="divide-y">
              {mentors.map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-5 py-3.5">
                  <Avatar name={m.name} image={m.image} size="lg" />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{m.name}</p>
                    <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
                      {m.headline ? <span className="truncate">{m.headline}</span> : null}
                      {m.github ? (
                        <a
                          href={`https://github.com/${m.github}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-pine hover:underline"
                        >
                          GitHub: {m.github}
                        </a>
                      ) : null}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={`Mentees (${mentees.length})`}>
          {mentees.length === 0 ? (
            <p className="px-5 py-4 text-sm text-muted-foreground">No other mentees have joined yet.</p>
          ) : (
            <ul className="grid divide-y sm:grid-cols-2 sm:divide-y-0">
              {mentees.map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-5 py-3 sm:py-3.5">
                  <Avatar name={m.name} image={m.image} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">
                      {m.name}
                      {m.id === viewer.user.id ? <span className="font-normal text-muted-foreground"> (you)</span> : null}
                    </p>
                    {m.headline ? <p className="truncate text-sm text-muted-foreground">{m.headline}</p> : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
