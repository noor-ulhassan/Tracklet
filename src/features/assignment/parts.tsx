"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, Play, RotateCcw, Send, Trash2 } from "lucide-react";
import { Avatar, Panel } from "@/components/app/bits";
import { RichText } from "@/components/app/rich-text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ActivityKind, AssignmentStatus } from "@/db/schema";
import { formatDay, timeAgo } from "@/lib/dates";
import { useAction } from "@/lib/use-action";
import { cn } from "@/lib/utils";
import {
  addComment,
  deleteProgressLog,
  logProgress,
  reopenAssignment,
  reviewAssignment,
  startAssignment,
  submitAssignment,
} from "@/server/actions/assignments";

function Callout({ tone, children }: { tone: "mint" | "iris" | "coral" | "butter"; children: React.ReactNode }) {
  const tones = {
    mint: "bg-mint text-mint-ink",
    iris: "bg-iris text-iris-ink",
    coral: "bg-coral text-coral-ink",
    butter: "bg-butter text-butter-ink",
  };
  return <div className={cn("rounded-xl px-4 py-3 text-sm leading-relaxed", tones[tone])}>{children}</div>;
}

function SubmissionPreview({ url, note }: { url: string | null; note: string | null }) {
  if (!url && !note) return null;
  return (
    <div className="space-y-2 rounded-xl border px-4 py-3 text-sm">
      {url ? (
        <a href={url} target="_blank" rel="noreferrer" className="block truncate font-medium text-pine hover:underline">
          {url.replace(/^https?:\/\//, "")}
        </a>
      ) : null}
      {note ? <p className="whitespace-pre-line text-muted-foreground">{note}</p> : null}
    </div>
  );
}

function minutesLabel(m: number) {
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return [h ? `${h} h` : null, rest ? `${rest} min` : null].filter(Boolean).join(" ") || "0 min";
}

/* -------------------------------------------------------------- mentee -- */

export function AssignmentActions(props: {
  assignmentId: string;
  status: AssignmentStatus;
  needsLink: boolean;
  submittedAt: string | null;
  completedAt: string | null;
  pointsAwarded: number | null;
  submissionUrl: string | null;
  submissionNote: string | null;
  feedback?: { body: string; author: string; when: string } | null;
}) {
  const router = useRouter();
  const [pending, act] = useAction();
  const { status } = props;

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    act(
      () =>
        submitAssignment({
          assignmentId: props.assignmentId,
          url: String(form.get("url") ?? ""),
          note: String(form.get("note") ?? ""),
        }),
      { onSuccess: () => router.refresh() },
    );
  }

  if (status === "done") {
    return (
      <Panel bodyClassName="space-y-3 p-5">
        <Callout tone="butter">
          Completed{props.completedAt ? ` ${timeAgo(new Date(props.completedAt))}` : ""}. You earned{" "}
          <span className="font-semibold">{props.pointsAwarded ?? 0} points</span>.
        </Callout>
        <SubmissionPreview url={props.submissionUrl} note={props.submissionNote} />
      </Panel>
    );
  }

  if (status === "submitted") {
    return (
      <Panel bodyClassName="space-y-3 p-5">
        <Callout tone="iris">
          With your mentor since {props.submittedAt ? timeAgo(new Date(props.submittedAt)) : "recently"}. You&apos;ll get a
          notification when they review it.
        </Callout>
        <SubmissionPreview url={props.submissionUrl} note={props.submissionNote} />
      </Panel>
    );
  }

  if (status === "todo") {
    return (
      <Panel bodyClassName="space-y-4 p-5">
        <p className="text-sm text-muted-foreground">Starting tells your mentors you&apos;re on it. You can log progress each day after that.</p>
        <Button
          size="lg"
          className="w-full"
          disabled={pending}
          onClick={() => act(() => startAssignment(props.assignmentId), { onSuccess: () => router.refresh() })}
        >
          {pending ? <Loader2 className="animate-spin" /> : <Play />}
          Start task
        </Button>
      </Panel>
    );
  }

  return (
    <Panel title="Send for review" bodyClassName="space-y-4 p-5">
      {status === "changes_requested" ? (
        <div className="space-y-3">
          <Callout tone="coral">Your mentor asked for changes. Update your work, then send it again.</Callout>
          {props.feedback ? (
            <blockquote className="rounded-xl border-l-[3px] border-coral-ink/40 bg-muted px-4 py-3">
              <RichText text={props.feedback.body} className="text-sm" />
              <footer className="mt-2 text-xs text-muted-foreground">
                {props.feedback.author}, {props.feedback.when}
              </footer>
            </blockquote>
          ) : null}
        </div>
      ) : null}
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="url">
            Link to your work{props.needsLink ? "" : <span className="font-normal text-muted-foreground"> (optional)</span>}
          </Label>
          <Input
            id="url"
            name="url"
            type="url"
            inputMode="url"
            placeholder="https://github.com/you/project"
            defaultValue={props.submissionUrl ?? ""}
            required={props.needsLink}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="note">Note for your mentor</Label>
          <Textarea
            id="note"
            name="note"
            rows={4}
            placeholder="What you did, and anything you'd like feedback on."
            defaultValue={props.submissionNote ?? ""}
          />
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <Send />}
          Send for review
        </Button>
      </form>
    </Panel>
  );
}

/* -------------------------------------------------------------- mentor -- */

export function ReviewPanel(props: {
  assignmentId: string;
  status: AssignmentStatus;
  defaultPoints: number;
  pointsAwarded: number | null;
  submittedAt: string | null;
  submissionUrl: string | null;
  submissionNote: string | null;
  menteeFirstName: string;
}) {
  const router = useRouter();
  const [pending, act] = useAction();
  const [decision, setDecision] = useState<"approve" | "changes" | null>(null);

  if (props.status === "done") {
    return (
      <Panel title="Review" bodyClassName="space-y-3 p-5">
        <Callout tone="butter">
          Marked complete with <span className="font-semibold">{props.pointsAwarded ?? 0} points</span>.
        </Callout>
        <SubmissionPreview url={props.submissionUrl} note={props.submissionNote} />
        <Button
          variant="outline"
          className="w-full"
          disabled={pending}
          onClick={() => act(() => reopenAssignment(props.assignmentId), { onSuccess: () => router.refresh() })}
        >
          <RotateCcw /> Reopen
        </Button>
      </Panel>
    );
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!decision) return;
    const form = new FormData(e.currentTarget);
    const raw = String(form.get("points") ?? "");
    act(
      () =>
        reviewAssignment({
          assignmentId: props.assignmentId,
          decision,
          feedback: String(form.get("feedback") ?? ""),
          points: raw === "" ? null : Number(raw),
        }),
      { onSuccess: () => router.refresh() },
    );
  }

  const waiting = props.status === "submitted";

  return (
    <Panel title="Review" bodyClassName="space-y-4 p-5">
      {waiting ? (
        <>
          <p className="text-sm text-muted-foreground">
            Sent {props.submittedAt ? timeAgo(new Date(props.submittedAt)) : "recently"}.
          </p>
          <SubmissionPreview url={props.submissionUrl} note={props.submissionNote} />
        </>
      ) : props.status === "changes_requested" ? (
        <Callout tone="coral">You asked for changes. Waiting for {props.menteeFirstName} to send it again.</Callout>
      ) : (
        <p className="text-sm text-muted-foreground">
          {props.menteeFirstName} hasn&apos;t sent this for review. For a video or reading you can still mark it complete.
        </p>
      )}
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="feedback">Feedback</Label>
          <Textarea id="feedback" name="feedback" rows={4} placeholder={`What ${props.menteeFirstName} did well, and what to improve.`} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="points">Points</Label>
          <Input id="points" name="points" type="number" min={0} max={1000} defaultValue={props.defaultPoints} className="w-28" />
        </div>
        <div className="grid gap-2">
          <Button type="submit" size="lg" disabled={pending} onClick={() => setDecision("approve")}>
            {pending && decision === "approve" ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
            Mark complete
          </Button>
          <Button type="submit" size="lg" variant="outline" disabled={pending} onClick={() => setDecision("changes")}>
            {pending && decision === "changes" ? <Loader2 className="animate-spin" /> : <RotateCcw />}
            Ask for changes
          </Button>
        </div>
      </form>
    </Panel>
  );
}

/* --------------------------------------------------------- progress log -- */

export function ProgressLog(props: {
  assignmentId: string;
  canEdit: boolean;
  isOwner: boolean;
  days: string[];
  todayKey: string;
  plannedDays: number | null;
  entries: { id: string; day: string; note: string; minutes: number | null }[];
  menteeFirstName: string;
}) {
  const router = useRouter();
  const [pending, act] = useAction();
  const [day, setDay] = useState(props.todayKey);
  const existing = props.entries.find((e) => e.day === day);
  const dayLabel = (d: string) =>
    d === props.todayKey ? "Today" : d === props.days[1] ? "Yesterday" : formatDay(d);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const raw = String(form.get("minutes") ?? "");
    act(
      () =>
        logProgress({
          assignmentId: props.assignmentId,
          day,
          note: String(form.get("note") ?? ""),
          minutes: raw === "" ? null : Number(raw),
        }),
      {
        onSuccess: () => {
          router.refresh();
        },
      },
    );
  }

  const count = props.entries.length;
  return (
    <Panel
      title="Daily progress"
      action={
        <span className="text-sm text-muted-foreground tabular">
          {props.plannedDays ? `Logged ${count} of ${props.plannedDays} days` : `Logged on ${count} ${count === 1 ? "day" : "days"}`}
        </span>
      }
    >
      {props.canEdit ? (
        <form key={`${day}-${existing?.id ?? "new"}`} onSubmit={onSubmit} className="space-y-3 border-b px-5 py-4">
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Day">
            {props.days.slice(0, 7).map((d) => {
              const logged = props.entries.some((e) => e.day === d);
              return (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={d === day}
                  onClick={() => setDay(d)}
                  className={cn(
                    "h-8 rounded-full border px-3 text-xs font-medium transition-colors",
                    d === day ? "border-pine bg-pine text-primary-foreground" : "bg-card text-muted-foreground hover:text-ink",
                  )}
                >
                  {dayLabel(d)}
                  {logged ? <span className="ml-1.5 inline-block size-1.5 rounded-full bg-current align-middle" aria-label="logged" /> : null}
                </button>
              );
            })}
          </div>
          <Label htmlFor="log-note" className="sr-only">
            What you did
          </Label>
          <Textarea
            id="log-note"
            name="note"
            rows={3}
            required
            minLength={2}
            defaultValue={existing?.note ?? ""}
            placeholder="What did you work on? Anything blocking you?"
          />
          <div className="flex flex-wrap items-center gap-3">
            <Label htmlFor="log-minutes" className="text-sm font-normal text-muted-foreground">
              Time spent
            </Label>
            <Input
              id="log-minutes"
              name="minutes"
              type="number"
              min={0}
              max={1440}
              step={5}
              placeholder="min"
              defaultValue={existing?.minutes ?? ""}
              className="w-24"
            />
            <Button type="submit" disabled={pending} className="ml-auto">
              {pending ? <Loader2 className="animate-spin" /> : null}
              {existing ? "Update entry" : "Save entry"}
            </Button>
          </div>
        </form>
      ) : null}

      {props.entries.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">
          {props.isOwner
            ? "Nothing logged yet. A line a day is enough: what you did and what's in your way."
            : `${props.menteeFirstName} hasn't logged progress on this yet.`}
        </p>
      ) : (
        <ol className="divide-y">
          {props.entries.map((e) => (
            <li key={e.id} className="group flex gap-4 px-5 py-3.5">
              <div className="w-24 shrink-0 text-sm">
                <p className="font-medium text-ink">{dayLabel(e.day)}</p>
                {e.minutes ? <p className="text-xs text-muted-foreground">{minutesLabel(e.minutes)}</p> : null}
              </div>
              <p className="min-w-0 flex-1 text-sm whitespace-pre-line text-ink/90">{e.note}</p>
              {props.canEdit ? (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Delete entry for ${dayLabel(e.day)}`}
                  className="opacity-60 hover:opacity-100"
                  disabled={pending}
                  onClick={() => act(() => deleteProgressLog(e.id), { onSuccess: () => router.refresh() })}
                >
                  <Trash2 />
                </Button>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

/* ------------------------------------------------------------ timeline -- */

const EVENT: Record<Exclude<ActivityKind, "comment">, { icon: typeof Play; text: string; tone: string }> = {
  started: { icon: Play, text: "started this task", tone: "bg-mint text-mint-ink" },
  submitted: { icon: Send, text: "sent it for review", tone: "bg-iris text-iris-ink" },
  approved: { icon: CheckCircle2, text: "marked it complete", tone: "bg-butter text-butter-ink" },
  changes_requested: { icon: RotateCcw, text: "asked for changes", tone: "bg-coral text-coral-ink" },
};

export function Timeline({
  items,
}: {
  items: {
    id: string;
    kind: ActivityKind;
    body: string | null;
    createdAt: string;
    authorName: string;
    authorImage: string | null;
    isMentee: boolean;
  }[];
}) {
  if (items.length === 0) {
    return <p className="px-5 py-6 text-sm text-muted-foreground">No messages yet. Questions and feedback show up here.</p>;
  }
  return (
    <ol className="space-y-5 px-5 py-5">
      {items.map((item) => {
        const when = (
          <span className="text-xs text-muted-foreground" suppressHydrationWarning>
            {timeAgo(new Date(item.createdAt))}
          </span>
        );
        if (item.kind === "comment") {
          return (
            <li key={item.id} className="flex gap-3">
              <Avatar name={item.authorName} image={item.authorImage} />
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  <span className="font-medium text-ink">{item.authorName}</span>{" "}
                  {!item.isMentee ? <span className="text-xs text-muted-foreground">mentor </span> : null}
                  {when}
                </p>
                <RichText text={item.body} className="mt-1 text-sm" />
              </div>
            </li>
          );
        }
        const meta = EVENT[item.kind];
        const Icon = meta.icon;
        return (
          <li key={item.id} className="flex gap-3">
            <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", meta.tone)}>
              <Icon className="size-4" />
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-ink">{item.authorName}</span> {meta.text} {when}
              </p>
              {item.body ? (
                <div className={cn("mt-2 rounded-xl bg-muted px-4 py-3", item.kind === "changes_requested" && "border-l-[3px] border-coral-ink/40")}>
                  <RichText text={item.body} className="text-sm" />
                </div>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function CommentBox({ assignmentId, placeholder }: { assignmentId: string; placeholder: string }) {
  const router = useRouter();
  const [pending, act] = useAction();
  const [value, setValue] = useState("");

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    act(() => addComment({ assignmentId, body: value }), {
      silent: true,
      onSuccess: () => {
        setValue("");
        router.refresh();
      },
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-2">
      <Label htmlFor="comment" className="sr-only">
        Message
      </Label>
      <Textarea
        id="comment"
        rows={2}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.form?.requestSubmit();
        }}
      />
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">Ctrl + Enter to send</span>
        <Button type="submit" size="sm" disabled={pending || !value.trim()}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          Send
        </Button>
      </div>
    </form>
  );
}
