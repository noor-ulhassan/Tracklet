import { Megaphone, Pin } from "lucide-react";
import { Avatar, EmptyState, PageHeader, Panel } from "@/components/app/bits";
import { RichText } from "@/components/app/rich-text";
import { timeAgo } from "@/lib/dates";
import { getAnnouncements } from "@/server/queries/shared";
import type { Viewer } from "@/server/session";
import { Composer } from "./composer";
import { PostMenu } from "./post-menu";

type ClanViewer = Viewer & { clan: NonNullable<Viewer["clan"]> };

export async function AnnouncementsPage({ viewer }: { viewer: ClanViewer }) {
  const isMentor = viewer.clan.role === "mentor";
  const posts = await getAnnouncements(viewer.clan.id, 50);
  const now = new Date();

  return (
    <div>
      <PageHeader
        title="Announcements"
        description={isMentor ? "News for your clan, with the important ones pinned." : "News from your mentors."}
      />
      <div className="space-y-4">
        {isMentor ? <Composer clanId={viewer.clan.id} clanName={viewer.clan.name} isAdmin={viewer.isAdmin} /> : null}

        {posts.length === 0 ? (
          <Panel>
            <EmptyState icon={Megaphone} title="No announcements yet">
              {isMentor
                ? "Write the first one. Your mentees get a notification and can read it here."
                : "When your mentors post something, you will get a notification and it will be here."}
            </EmptyState>
          </Panel>
        ) : (
          posts.map((p) => {
            const canManage = isMentor && (p.clanId !== null || viewer.isAdmin);
            const author = p.authorName ?? "A mentor";
            return (
              <Panel key={p.id} className="px-5 py-4">
                <article>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1.5">
                      {p.pinned || p.clanId === null ? (
                        <div className="flex flex-wrap gap-1.5">
                          {p.pinned ? (
                            <span className="inline-flex h-6 items-center gap-1 rounded-full bg-butter px-2.5 text-xs font-medium text-butter-ink">
                              <Pin className="size-3" aria-hidden /> Pinned
                            </span>
                          ) : null}
                          {p.clanId === null ? (
                            <span className="inline-flex h-6 items-center rounded-full bg-iris px-2.5 text-xs font-medium text-iris-ink">
                              Everyone
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                      <h2 className="font-sans text-[1.05rem] font-semibold text-ink">{p.title}</h2>
                    </div>
                    {canManage ? <PostMenu id={p.id} title={p.title} pinned={p.pinned} /> : null}
                  </div>
                  <RichText text={p.body} className="mt-2" />
                  <div className="mt-4 flex items-center gap-2.5 text-sm text-muted-foreground">
                    <Avatar name={author} image={p.authorImage} size="sm" />
                    <span>
                      {author} · {timeAgo(p.createdAt, now)}
                    </span>
                  </div>
                </article>
              </Panel>
            );
          })
        )}
      </div>
    </div>
  );
}
