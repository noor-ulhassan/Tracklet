import Link from "next/link";
import { ClipboardCheck, Clock, Flag, Inbox, ListPlus } from "lucide-react";
import { Avatar } from "@/components/app/bits";
import { AssignDrawer } from "@/features/tasks/assign-drawer";
import { cn } from "@/lib/utils";
import { MemberMenu } from "./member-menu";
import type { RosterItem } from "./roster";

const TONE = {
  good: { pill: "bg-mint text-mint-ink", dot: "bg-mint-ink" },
  warn: { pill: "bg-butter text-butter-ink", dot: "bg-butter-ink" },
  bad: { pill: "bg-coral text-coral-ink", dot: "bg-coral-ink" },
} as const;

export type MenteeCardItem = RosterItem & { overdue: number; quiet: boolean };

export function MenteeCards({ rows }: { rows: MenteeCardItem[] }) {
  return (
    <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
      {rows.map((r) => {
        const tone = TONE[r.standing.tone];
        const pct = r.total === 0 ? 0 : Math.round((r.done / r.total) * 100);
        const empty = r.total === 0;
        return (
          <li
            key={r.id}
            className="group relative rounded-2xl border bg-card p-5 shadow-sm transition-all hover:border-pine/40 hover:shadow-md"
          >
            <div className="flex items-start gap-3">
              <Avatar name={r.name} image={r.image} size="lg" />
              <div className="min-w-0 flex-1">
                <Link
                  href={`/people/${r.id}`}
                  className="block truncate rounded-sm font-medium text-ink outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-ring/60"
                >
                  {r.name}
                </Link>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock className="size-3" /> {r.lastActive}
                </p>
              </div>
              <span className={cn("inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium", tone.pill)}>
                <span className={cn("size-1.5 rounded-full", tone.dot)} />
                {r.standing.tone === "good" ? "On track" : r.standing.tone === "warn" ? "Slipping" : "At risk"}
              </span>
              <div className="relative z-10 -mr-1.5">
                <MemberMenu membershipId={r.membershipId} name={r.name} role="mentee" />
              </div>
            </div>

            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-xs text-muted-foreground">
                <span>Tasks done</span>
                <span className="tabular">
                  {r.done} of {r.total}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Tasks done">
                <div className="h-full rounded-full bg-pine" style={{ width: `${pct}%` }} />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              {empty ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-butter px-2 py-0.5 text-xs font-medium text-butter-ink">
                  <Inbox className="size-3" /> No tasks yet
                </span>
              ) : null}
              {r.waiting > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-pine-wash px-2 py-0.5 text-xs font-medium text-pine-deep">
                  <ClipboardCheck className="size-3" /> {r.waiting} to review
                </span>
              ) : null}
              {r.overdue > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-coral px-2 py-0.5 text-xs font-medium text-coral-ink">
                  <Flag className="size-3" /> {r.overdue} overdue
                </span>
              ) : null}
              <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                {r.attendance} attendance
              </span>
              <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular">
                {r.points} points
              </span>
            </div>

            <div className="relative z-10 mt-4 flex items-center justify-between">
              <AssignDrawer
                menteeId={r.id}
                menteeName={r.name}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors",
                  empty ? "bg-pine text-white hover:bg-pine-deep" : "border text-muted-foreground hover:border-pine/40 hover:text-pine",
                )}
              >
                <ListPlus className="size-3.5" /> Assign work
              </AssignDrawer>
              <span className="text-xs font-medium text-pine opacity-0 transition-opacity group-hover:opacity-100">Open profile</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
