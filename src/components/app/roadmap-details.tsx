import { CalendarClock, ExternalLink, Flag, Timer } from "lucide-react";
import { formatDays, formatVideo } from "@/lib/estimate";
import type { RoadmapItem } from "@/data/roadmaps";

/** What a roadmap item includes: how long it takes, what to learn, what to hand in and every link. */
export function RoadmapDetails({ item }: { item: RoadmapItem }) {
  const days = formatDays(item.minDays, item.maxDays);
  const video = formatVideo(item.videoHours);
  const empty = !days && !item.pace && !item.brief && !item.deliverable && item.links.length === 0;
  if (empty) return <p className="text-sm text-muted-foreground">No extra details for this one. Your mentor will explain what to do.</p>;
  return (
    <div className="space-y-3 text-sm">
      {item.brief ? <p className="leading-relaxed whitespace-pre-line text-ink/90">{item.brief}</p> : null}
      {days || item.pace || item.deliverable ? (
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {days ? (
            <div className="rounded-lg bg-muted/70 px-3 py-2">
              <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <CalendarClock className="size-3.5" /> Estimated time
              </dt>
              <dd className="mt-0.5 font-medium text-ink">
                {days}
                {video ? <span className="block text-xs font-normal text-muted-foreground">{video}</span> : null}
              </dd>
            </div>
          ) : null}
          {item.pace ? (
            <div className="rounded-lg bg-muted/70 px-3 py-2">
              <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Timer className="size-3.5" /> Timing
              </dt>
              <dd className="mt-0.5 font-medium text-ink">{item.pace}</dd>
            </div>
          ) : null}
          {item.deliverable ? (
            <div className="rounded-lg bg-muted/70 px-3 py-2">
              <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Flag className="size-3.5" /> What to hand in
              </dt>
              <dd className="mt-0.5 font-medium text-ink">{item.deliverable}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
      {item.links.length > 0 ? (
        <ul className="space-y-1.5">
          {item.links.map((l) => (
            <li key={l.url}>
              <a
                href={l.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex max-w-full items-center gap-1.5 rounded-md font-medium text-pine hover:underline focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
              >
                <ExternalLink className="size-3.5 shrink-0" />
                <span className="truncate">{l.label}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
