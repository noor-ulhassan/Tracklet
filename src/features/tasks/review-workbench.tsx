"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  RotateCcw,
  Search,
} from "lucide-react";
import { Avatar, EmptyState, KIND_META, KindIcon, Panel } from "@/components/app/bits";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import type { TaskKind } from "@/db/schema";
import { useAction } from "@/lib/use-action";
import { decisionFrom } from "@/lib/decision";
import { cn } from "@/lib/utils";
import { reviewAssignment } from "@/server/actions/assignments";

export type WorkbenchItem = {
  id: string;
  /** When it was sent. Work sent back and sent again counts as new. */
  sentAt: string | null;
  menteeId: string;
  menteeName: string;
  menteeImage: string | null;
  taskTitle: string;
  kind: TaskKind;
  points: number;
  pointsAwarded: number | null;
  sent: string | null;
  waitingDays: number;
  late: boolean;
  due: string | null;
  reviewed: string | null;
  submissionUrl: string | null;
  submissionNote: string | null;
  logCount: number;
  logTime: string | null;
  recentLogs: { day: string; note: string; time: string | null }[];
};

type Tab = "waiting" | "sentBack" | "reviewed";

const TEMPLATES = [
  "Solid work. This meets the bar.",
  "Good effort. A couple of things to tighten before this is done.",
  "Nearly there. See the notes below.",
  "Please work through the points below and send it again.",
];

function shortUrl(raw: string) {
  try {
    const u = new URL(raw);
    const path = u.pathname === "/" ? "" : u.pathname.replace(/\/$/, "");
    return u.hostname.replace(/^www\./, "") + path;
  } catch {
    return raw;
  }
}

/**
 * The review page: a queue on the left of your attention, and a drawer that opens beside it so
 * you can read the work, write feedback and move straight on to the next submission.
 */
export function ReviewWorkbench({
  waiting,
  sentBack,
  reviewed,
  startOpen,
}: {
  startOpen?: string;
  waiting: WorkbenchItem[];
  sentBack: WorkbenchItem[];
  reviewed: WorkbenchItem[];
}) {
  const [tab, setTab] = useState<Tab>("waiting");
  const [query, setQuery] = useState("");
  const [lateOnly, setLateOnly] = useState(false);
  const [openId, setOpenId] = useState<string | null>(startOpen ?? null);
  // Hides work the moment it is reviewed, before the refreshed list arrives.
  const [done, setDone] = useState<Set<string>>(() => new Set());

  const lists = { waiting, sentBack, reviewed };
  const queue = useMemo(
    () => waiting.filter((i) => !done.has(`${i.id}@${i.sentAt}`)),
    [waiting, done],
  );

  const shown = useMemo(() => {
    const base = tab === "waiting" ? queue : lists[tab];
    const q = query.trim().toLowerCase();
    return base.filter(
      (i) =>
        (!lateOnly || i.late) &&
        (!q || i.menteeName.toLowerCase().includes(q) || i.taskTitle.toLowerCase().includes(q)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, queue, sentBack, reviewed, query, lateOnly]);

  const openIndex = openId ? queue.findIndex((i) => i.id === openId) : -1;
  const openItem = openIndex >= 0 ? queue[openIndex] : null;

  function close() {
    setOpenId(null);
    // Forget the link that opened this, so a reload shows the list.
    if (window.location.search) window.history.replaceState(null, "", "/reviews");
  }

  function afterReview(id: string) {
    const rest = queue.filter((i) => i.id !== id);
    const nextItem = rest[Math.min(openIndex, rest.length - 1)] ?? null;
    const sentAt = queue.find((i) => i.id === id)?.sentAt ?? null;
    setDone((prev) => new Set(prev).add(`${id}@${sentAt}`));
    setOpenId(nextItem?.id ?? null);
  }

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "waiting", label: "To review", count: queue.length },
    { id: "sentBack", label: "Sent back", count: sentBack.length },
    { id: "reviewed", label: "Reviewed lately", count: reviewed.length },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-[2rem] leading-tight font-semibold tracking-[-0.03em] text-ink">Reviews</h1>
          <p className="mt-1.5 text-[0.95rem] text-muted-foreground">
            {queue.length === 0
              ? "Nothing is waiting on you."
              : `${queue.length} ${queue.length === 1 ? "submission" : "submissions"} to review${sentBack.length ? `, ${sentBack.length} sent back and waiting on mentees` : ""}.`}
          </p>
        </div>
        {queue.length > 0 ? (
          <Button size="lg" onClick={() => setOpenId(queue[0].id)}>
            <ChevronRight /> Review next
          </Button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-1 border-b" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
              tab === t.id ? "border-pine text-pine-deep" : "border-transparent text-muted-foreground hover:text-ink",
            )}
          >
            {t.label}
            {t.count > 0 ? (
              <span
                className={cn(
                  "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs tabular",
                  t.id === "waiting" ? "bg-pine-wash text-pine-deep" : t.id === "sentBack" ? "bg-coral text-coral-ink" : "bg-muted text-muted-foreground",
                )}
              >
                {t.count}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {lists[tab].length > 0 || (tab === "waiting" && queue.length > 0) ? (
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search a mentee or task"
              aria-label="Search a mentee or task"
              className="h-10 bg-card pl-9"
            />
          </div>
          {tab !== "reviewed" ? (
            <button
              type="button"
              aria-pressed={lateOnly}
              onClick={() => setLateOnly((v) => !v)}
              className={cn(
                "inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-sm transition-colors",
                lateOnly ? "border-late/40 bg-coral text-coral-ink" : "bg-card text-muted-foreground hover:text-ink",
              )}
            >
              <Clock className="size-4" /> Late only
            </button>
          ) : null}
        </div>
      ) : null}

      <Panel>
        {shown.length === 0 ? (
          <EmptyState icon={CheckCheck} title={tab === "waiting" ? "Nothing waiting for review" : tab === "sentBack" ? "Nothing sent back" : "Nothing reviewed lately"}>
            {query || lateOnly
              ? "Nothing matches. Clear the search or the late filter."
              : tab === "waiting"
                ? "When a mentee sends work for review, it shows up here, oldest first."
                : tab === "sentBack"
                  ? "Work you send back with notes waits here until the mentee sends it again."
                  : "Work you mark complete stays here for two weeks."}
          </EmptyState>
        ) : (
          <ul className="divide-y">
            {shown.map((it) => (
              <li key={it.id} className="group relative flex flex-wrap items-start gap-x-4 gap-y-3 px-5 py-4 transition-colors hover:bg-muted/50 sm:flex-nowrap">
                <Avatar name={it.menteeName} image={it.menteeImage} size="lg" />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-ink">{it.menteeName}</span>
                    {it.late ? (
                      <span className="inline-flex h-5 items-center rounded-full bg-coral px-2 text-xs font-medium text-coral-ink">Sent late</span>
                    ) : null}
                    {tab === "waiting" && it.waitingDays >= 3 ? (
                      <span className="inline-flex h-5 items-center rounded-full bg-butter px-2 text-xs font-medium text-butter-ink">
                        Waiting {it.waitingDays} days
                      </span>
                    ) : null}
                  </p>
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                    <KindIcon kind={it.kind} className="size-3.5" />
                    <span className="text-ink/90">{it.taskTitle}</span>
                    <span>{KIND_META[it.kind].label}</span>
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {tab === "reviewed"
                      ? `Marked complete ${it.reviewed ?? ""}${it.pointsAwarded != null ? `, ${it.pointsAwarded} points` : ""}`
                      : tab === "sentBack"
                        ? `Sent back ${it.reviewed ?? ""}`
                        : `Sent ${it.sent ?? "recently"}${it.logCount ? `, ${it.logCount} progress ${it.logCount === 1 ? "entry" : "entries"}` : ""}`}
                  </p>
                </div>
                {tab === "waiting" ? (
                  <Button className="shrink-0" onClick={() => setOpenId(it.id)}>
                    Review
                  </Button>
                ) : (
                  <Link href={`/assignments/${it.id}`} className={cn(buttonVariants({ variant: "outline" }), "shrink-0")}>
                    Open
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Sheet open={!!openItem} onOpenChange={(o) => !o && close()}>
        <SheetContent side="right" className="gap-0 overflow-y-auto bg-paper data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
          {openItem ? (
            <ReviewBody
              key={openItem.id}
              item={openItem}
              position={`${openIndex + 1} of ${queue.length}`}
              onPrev={openIndex > 0 ? () => setOpenId(queue[openIndex - 1].id) : undefined}
              onNext={openIndex < queue.length - 1 ? () => setOpenId(queue[openIndex + 1].id) : undefined}
              onReviewed={() => afterReview(openItem.id)}
            />
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function ReviewBody({
  item,
  position,
  onPrev,
  onNext,
  onReviewed,
}: {
  item: WorkbenchItem;
  position: string;
  onPrev?: () => void;
  onNext?: () => void;
  onReviewed: () => void;
}) {
  const [pending, act] = useAction();
  const [decision, setDecision] = useState<"approve" | "changes">("approve");
  const [feedback, setFeedback] = useState("");
  const [points, setPoints] = useState(String(item.points));
  const first = item.menteeName.split(" ")[0];

  function submit(e: FormEvent) {
    e.preventDefault();
    const decision = decisionFrom(e);
    setDecision(decision);
    act(
      () =>
        reviewAssignment({
          assignmentId: item.id,
          decision,
          feedback,
          points: points === "" ? null : Number(points),
        }),
      { onSuccess: onReviewed },
    );
  }

  return (
    <>
      <SheetHeader className="gap-3 border-b bg-card px-6 py-5">
        <div className="flex items-center gap-3 pr-8">
          <Avatar name={item.menteeName} image={item.menteeImage} size="lg" />
          <div className="min-w-0">
            <SheetTitle className="truncate font-heading text-lg">{item.taskTitle}</SheetTitle>
            <SheetDescription className="truncate">
              <Link href={`/people/${item.menteeId}`} className="font-medium text-pine hover:underline">
                {item.menteeName}
              </Link>
              {item.sent ? `, sent ${item.sent}` : null}
            </SheetDescription>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="inline-flex h-6 items-center gap-1 rounded-full bg-muted px-2.5 font-medium text-muted-foreground">
              <KindIcon kind={item.kind} className="size-3" /> {KIND_META[item.kind].label}
            </span>
            {item.due ? <span className="inline-flex h-6 items-center rounded-full bg-muted px-2.5 font-medium text-muted-foreground">{item.due}</span> : null}
            {item.late ? <span className="inline-flex h-6 items-center rounded-full bg-coral px-2.5 font-medium text-coral-ink">Sent late</span> : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button type="button" variant="outline" size="icon-sm" onClick={onPrev} disabled={!onPrev} aria-label="Previous submission">
              <ChevronLeft />
            </Button>
            <span className="px-1 text-xs text-muted-foreground tabular">{position}</span>
            <Button type="button" variant="outline" size="icon-sm" onClick={onNext} disabled={!onNext} aria-label="Next submission">
              <ChevronRight />
            </Button>
          </div>
        </div>
      </SheetHeader>

      <div className="space-y-5 p-6">
        <section className="space-y-2">
          <h3 className="text-sm font-medium text-ink">What they sent</h3>
          {item.submissionUrl || item.submissionNote ? (
            <div className="space-y-2 rounded-xl border bg-card px-4 py-3 text-sm">
              {item.submissionUrl ? (
                <a href={item.submissionUrl} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 font-medium text-pine hover:underline">
                  <span className="truncate">{shortUrl(item.submissionUrl)}</span>
                  <ArrowUpRight className="size-3.5 shrink-0" aria-hidden />
                </a>
              ) : null}
              {item.submissionNote ? <p className="whitespace-pre-line text-muted-foreground">{item.submissionNote}</p> : null}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed px-4 py-3 text-sm text-muted-foreground">No link or note with this one.</p>
          )}
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-medium text-ink">
            Progress log
            <span className="ml-2 font-normal text-muted-foreground">
              {item.logCount === 0 ? "nothing logged" : `${item.logCount} ${item.logCount === 1 ? "entry" : "entries"}${item.logTime ? `, ${item.logTime} in all` : ""}`}
            </span>
          </h3>
          {item.recentLogs.length > 0 ? (
            <ol className="space-y-2">
              {item.recentLogs.map((l, i) => (
                <li key={i} className="rounded-xl border bg-card px-4 py-2.5 text-sm">
                  <p className="text-xs text-muted-foreground">
                    {l.day}
                    {l.time ? `, ${l.time}` : ""}
                  </p>
                  <p className="mt-0.5 line-clamp-3 whitespace-pre-line text-ink/90">{l.note}</p>
                </li>
              ))}
            </ol>
          ) : null}
          <Link href={`/assignments/${item.id}`} className="inline-block text-sm font-medium text-pine hover:underline">
            Open the full page
          </Link>
        </section>

        <form onSubmit={submit} className="space-y-4 rounded-2xl border bg-card p-5">
          <div className="space-y-2">
            <Label htmlFor="review-feedback">Feedback for {first}</Label>
            <div className="flex flex-wrap gap-1.5">
              {TEMPLATES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFeedback((f) => (f ? `${f}\n${t}` : t))}
                  className="rounded-full border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-pine/40 hover:text-pine"
                >
                  {t}
                </button>
              ))}
            </div>
            <Textarea
              id="review-feedback"
              rows={4}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder={`What ${first} did well, and what to improve.`}
            />
          </div>
          <div className="flex items-end gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="review-points">Points</Label>
              <Input id="review-points" type="number" min={0} max={1000} value={points} onChange={(e) => setPoints(e.target.value)} className="w-28" />
            </div>
            <p className="pb-2 text-xs text-muted-foreground">Task is worth {item.points}.</p>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button type="submit" size="lg" disabled={pending} value="approve">
              {pending && decision === "approve" ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
              Mark complete
            </Button>
            <Button type="submit" size="lg" variant="outline" disabled={pending} value="changes">
              {pending && decision === "changes" ? <Loader2 className="animate-spin" /> : <RotateCcw />}
              Ask for changes
            </Button>
          </div>
        </form>
      </div>
    </>
  );
}
