import Link from "next/link";
import { ArrowUpRight, CheckCheck } from "lucide-react";
import { Avatar, EmptyState, KIND_META, KindIcon, PageHeader, Panel } from "@/components/app/bits";
import { buttonVariants } from "@/components/ui/button";
import { timeAgo } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { getReviewQueue } from "@/server/queries/mentor";

function shortUrl(raw: string) {
  try {
    const u = new URL(raw);
    const path = u.pathname === "/" ? "" : u.pathname.replace(/\/$/, "");
    return u.hostname.replace(/^www\./, "") + path;
  } catch {
    return raw;
  }
}

export async function ReviewQueue({ clanId }: { clanId: string }) {
  const items = await getReviewQueue(clanId);
  const now = new Date();
  return (
    <div>
      <PageHeader
        title="Reviews"
        description={
          items.length === 0
            ? "Submitted work waits here until you review it."
            : `${items.length} ${items.length === 1 ? "submission is" : "submissions are"} waiting, oldest first.`
        }
      />
      <Panel>
        {items.length === 0 ? (
          <EmptyState icon={CheckCheck} title="Nothing waiting for review">
            When a mentee sends work for review, it appears here, oldest first.
          </EmptyState>
        ) : (
          <ul className="divide-y">
            {items.map((it) => {
              const sent = it.submittedAt ? new Date(it.submittedAt) : null;
              const days = sent ? Math.floor((now.getTime() - sent.getTime()) / 86_400_000) : 0;
              return (
                <li key={it.id} className="flex flex-wrap items-start gap-x-4 gap-y-3 px-5 py-4 sm:flex-nowrap">
                  <Avatar name={it.menteeName} image={it.menteeImage} size="lg" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-medium text-ink">{it.menteeName}</p>
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                      <KindIcon kind={it.kind} className="size-3.5" />
                      <span className="text-ink/90">{it.taskTitle}</span>
                      <span>{KIND_META[it.kind].label}</span>
                    </p>
                    <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      {sent ? <span>Sent {timeAgo(sent, now)}</span> : null}
                      {days >= 3 ? (
                        <span className="inline-flex h-6 items-center rounded-full bg-coral px-2.5 text-xs font-medium text-coral-ink">
                          Waiting {days} days
                        </span>
                      ) : null}
                    </p>
                    {it.submissionUrl ? (
                      <a
                        href={it.submissionUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex max-w-full items-center gap-1 text-sm text-pine hover:underline"
                      >
                        <span className="truncate">{shortUrl(it.submissionUrl)}</span>
                        <ArrowUpRight className="size-3.5 shrink-0" aria-hidden />
                      </a>
                    ) : null}
                    {it.submissionNote ? (
                      <p className="line-clamp-2 max-w-[70ch] text-sm text-muted-foreground">{it.submissionNote}</p>
                    ) : null}
                  </div>
                  <Link href={`/assignments/${it.id}`} className={cn(buttonVariants(), "shrink-0")}>
                    Review
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
