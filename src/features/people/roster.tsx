import Link from "next/link";
import { Avatar } from "@/components/app/bits";
import { cn } from "@/lib/utils";
import { MemberMenu } from "./member-menu";

export type RosterItem = {
  id: string;
  membershipId: string;
  name: string;
  email: string;
  image: string | null;
  standing: { tone: "good" | "warn" | "bad"; label: string };
  open: number;
  waiting: number;
  done: number;
  total: number;
  points: number;
  attendance: string;
  lastActive: string;
};

const TONE = {
  good: "bg-mint text-mint-ink",
  warn: "bg-butter text-butter-ink",
  bad: "bg-coral text-coral-ink",
} as const;

function StandingPill({ standing, className }: { standing: RosterItem["standing"]; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium whitespace-nowrap",
        TONE[standing.tone],
        className,
      )}
    >
      {standing.label}
    </span>
  );
}

const COLUMNS =
  "grid grid-cols-[minmax(0,1fr)_3.5rem_2rem] items-center gap-x-3 xl:grid-cols-[minmax(0,1.7fr)_9.5rem_4rem_5.5rem_5.5rem_4rem_5rem_7.5rem_2rem]";

export function Roster({ rows }: { rows: RosterItem[] }) {
  return (
    <div>
      <div
        className={cn(COLUMNS, "hidden border-b px-5 py-2.5 text-xs font-medium text-muted-foreground xl:grid")}
        aria-hidden
      >
        <span>Name</span>
        <span>Standing</span>
        <span className="text-right">Open</span>
        <span className="text-right">With mentor</span>
        <span className="text-right">Done</span>
        <span className="text-right">Points</span>
        <span className="text-right">Attendance</span>
        <span>Last active</span>
        <span />
      </div>
      <div className={cn(COLUMNS, "border-b px-5 py-2 text-xs font-medium text-muted-foreground xl:hidden")} aria-hidden>
        <span>Name</span>
        <span className="text-right">Open</span>
        <span />
      </div>
      <ul className="divide-y">
        {rows.map((r) => (
          <li key={r.id} className={cn(
              COLUMNS,
              "relative px-5 py-3.5 transition-colors hover:bg-muted/50",
              r.standing.tone === "bad" && "shadow-[inset_3px_0_0_var(--coral-ink)]",
              r.standing.tone === "warn" && "shadow-[inset_3px_0_0_var(--butter-ink)]",
            )}>
            <div className="flex min-w-0 items-center gap-3">
              <Avatar name={r.name} image={r.image} size="lg" className="hidden sm:grid" />
              <div className="min-w-0">
                <Link
                  href={`/people/${r.id}`}
                  className="block truncate rounded-sm font-medium text-ink outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring/60 focus-visible:after:ring-inset"
                >
                  {r.name}
                </Link>
                <span className="block truncate text-sm text-muted-foreground">{r.email}</span>
                <StandingPill standing={r.standing} className="mt-1.5 xl:hidden" />
                <span className="mt-1 hidden text-xs text-muted-foreground sm:block xl:hidden">
                  {r.done} of {r.total} done · {r.attendance} attendance · {r.lastActive}
                </span>
              </div>
            </div>
            <StandingPill standing={r.standing} className="hidden justify-self-start xl:inline-flex" />
            <span className="text-right text-sm font-medium text-ink tabular">{r.open}</span>
            <span className="hidden text-right text-sm text-ink tabular xl:block">{r.waiting}</span>
            <span className="hidden text-right text-sm text-ink tabular xl:block">
              {r.done} of {r.total}
            </span>
            <span className="hidden text-right text-sm text-ink tabular xl:block">{r.points}</span>
            <span className="hidden text-right text-sm text-ink tabular xl:block">{r.attendance}</span>
            <span className="hidden text-sm text-muted-foreground xl:block">{r.lastActive}</span>
            <div className="relative z-10 justify-self-end">
              <MemberMenu membershipId={r.membershipId} name={r.name} role="mentee" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
