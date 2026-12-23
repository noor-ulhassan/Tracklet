"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KIND_META } from "@/components/app/bits";
import { Panel } from "@/components/app/bits";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { TaskKind } from "@/db/schema";
import { useAction } from "@/lib/use-action";
import { cn } from "@/lib/utils";
import { createTask, deleteTask, updateTask } from "@/server/actions/tasks";
import { leaveDeleted, navigate } from "@/components/app/nav-progress";

type Audience = "clan" | "selected";

export type TaskFormValues = {
  id: string;
  title: string;
  kind: TaskKind;
  dueDate: string | null;
  estimateHours: number | null;
  estimateMinDays: number | null;
  estimateMaxDays: number | null;
  points: number;
  resourceUrl: string | null;
  brief: string | null;
  deliverable: string | null;
  audience: Audience;
  menteeIds: string[];
};

const KINDS = Object.keys(KIND_META) as TaskKind[];

export function TaskForm({
  clanId,
  mentees,
  task,
  presetMenteeId,
  onDone,
}: {
  clanId: string;
  mentees: { id: string; name: string }[];
  task?: TaskFormValues;
  presetMenteeId?: string;
  /** Called after saving instead of opening the task page, e.g. to close a drawer. */
  onDone?: () => void;
}) {
  const router = useRouter();
  const [pending, act] = useAction();
  const [title, setTitle] = useState(task?.title ?? "");
  const [kind, setKind] = useState<TaskKind>(task?.kind ?? "assignment");
  const [dueDate, setDueDate] = useState(task?.dueDate ?? "");
  const [minDays, setMinDays] = useState(task?.estimateMinDays != null ? String(task.estimateMinDays) : "");
  const [maxDays, setMaxDays] = useState(task?.estimateMaxDays != null ? String(task.estimateMaxDays) : "");
  const lowDays = Math.round(Number(minDays || maxDays));
  const [points, setPoints] = useState(String(task?.points ?? 10));
  const [resourceUrl, setResourceUrl] = useState(task?.resourceUrl ?? "");
  const [brief, setBrief] = useState(task?.brief ?? "");
  const [deliverable, setDeliverable] = useState(task?.deliverable ?? "");
  const [audience, setAudience] = useState<Audience>(task?.audience ?? (presetMenteeId ? "selected" : "clan"));
  const [picked, setPicked] = useState<Set<string>>(new Set(task?.menteeIds ?? (presetMenteeId ? [presetMenteeId] : [])));

  function toggle(id: string, on: boolean) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const input = {
      title,
      kind,
      dueDate: dueDate || undefined,
      estimateHours: task?.estimateHours ?? null,
      estimateMinDays: minDays.trim() ? Math.max(1, Math.round(Number(minDays))) : null,
      estimateMaxDays: maxDays.trim() ? Math.max(1, Math.round(Number(maxDays))) : null,
      points: Number(points),
      resourceUrl,
      brief,
      deliverable,
      audience,
      menteeIds: audience === "selected" ? [...picked] : [],
    };
    if (task) {
      act(() => updateTask({ ...input, taskId: task.id }), { onSuccess: () => navigate(router, `/tasks/${task.id}`) });
    } else {
      act(() => createTask({ ...input, clanId }), { onSuccess: (data) => (onDone ? onDone() : navigate(router, `/tasks/${data.id}`)) });
    }
  }

  function remove() {
    if (!task) return;
    act(() => deleteTask(task.id), { onSuccess: () => leaveDeleted(router, "/tasks") });
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <Panel bodyClassName="space-y-6 p-5 sm:p-6">
        <div className="space-y-2">
          <Label htmlFor="title">Title</Label>
          <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={140} />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="kind">Kind</Label>
            <Select value={kind} onValueChange={(v) => setKind(v as TaskKind)}>
              <SelectTrigger id="kind" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {KINDS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {KIND_META[k].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="est-min">Estimated time in days</Label>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Input
                id="est-min"
                type="number"
                inputMode="numeric"
                min={1}
                max={365}
                value={minDays}
                onChange={(e) => setMinDays(e.target.value)}
                placeholder="From"
                aria-label="Shortest, in days"
              />
              <span>to</span>
              <Input
                id="est-max"
                type="number"
                inputMode="numeric"
                min={1}
                max={365}
                value={maxDays}
                onChange={(e) => setMaxDays(e.target.value)}
                placeholder="To"
                aria-label="Longest, in days"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="due">Due date</Label>
            <Input id="due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            {lowDays >= 1 ? (
              <button
                type="button"
                onClick={() => setDueDate(daysFromToday(lowDays))}
                className="text-xs font-medium text-pine hover:underline"
              >
                Set it {lowDays} {lowDays === 1 ? "day" : "days"} from today
              </button>
            ) : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="points">Points</Label>
            <Input
              id="points"
              type="number"
              inputMode="numeric"
              min={0}
              max={1000}
              step={1}
              value={points}
              onChange={(e) => setPoints(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="resource">Resource link</Label>
          <Input
            id="resource"
            type="url"
            value={resourceUrl}
            onChange={(e) => setResourceUrl(e.target.value)}
            placeholder="https://"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="brief">Brief</Label>
          <Textarea id="brief" value={brief} onChange={(e) => setBrief(e.target.value)} rows={8} maxLength={8000} />
          <p className="text-sm text-muted-foreground">
            Put each step on its own line starting with - to show it as a list.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="deliverable">What they hand in</Label>
          <Input
            id="deliverable"
            value={deliverable}
            onChange={(e) => setDeliverable(e.target.value)}
            maxLength={600}
            placeholder="A link to the repository and a short note"
          />
        </div>
      </Panel>

      <Panel title="Who gets this task" bodyClassName="space-y-4 p-5 sm:p-6">
        <RadioGroup value={audience} onValueChange={(v) => setAudience(v as Audience)} className="gap-3">
          <div className="flex items-start gap-3">
            <RadioGroupItem id="aud-clan" value="clan" className="mt-0.5" />
            <Label htmlFor="aud-clan" className="block cursor-pointer font-medium">
              Whole clan
              <span className="mt-0.5 block text-sm font-normal text-muted-foreground">
                Every mentee, including people who join later.
              </span>
            </Label>
          </div>
          <div className="flex items-start gap-3">
            <RadioGroupItem id="aud-selected" value="selected" className="mt-0.5" />
            <Label htmlFor="aud-selected" className="block cursor-pointer font-medium">
              Pick mentees
              <span className="mt-0.5 block text-sm font-normal text-muted-foreground">
                Only the people you choose below.
              </span>
            </Label>
          </div>
        </RadioGroup>

        {audience === "selected" ? (
          mentees.length === 0 ? (
            <p className="text-sm text-muted-foreground">There are no mentees in this clan yet.</p>
          ) : (
            <fieldset className="rounded-xl border">
              <legend className="sr-only">Mentees</legend>
              <ul className="max-h-72 divide-y overflow-y-auto">
                {mentees.map((m) => (
                  <li key={m.id}>
                    <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5 text-sm hover:bg-muted/60">
                      <Checkbox checked={picked.has(m.id)} onCheckedChange={(v) => toggle(m.id, v === true)} />
                      <span className="text-ink">{m.name}</span>
                    </label>
                  </li>
                ))}
              </ul>
              <p className="border-t px-4 py-2 text-xs text-muted-foreground tabular">{picked.size} selected</p>
            </fieldset>
          )
        ) : null}
      </Panel>

      <div className={cn("flex flex-wrap items-center gap-3", task ? "justify-between" : "justify-end")}>
        {task ? (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" variant="outline" className="text-late hover:text-late" disabled={pending}>
                Delete task
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this task?</AlertDialogTitle>
                <AlertDialogDescription>
                  Deleting it also removes every mentee&apos;s progress and submissions for it.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep task</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={remove}>Delete task</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : null}
        <div className="flex items-center gap-2">
          <Link href={task ? `/tasks/${task.id}` : "/tasks"} className={buttonVariants({ variant: "ghost" })}>
            Cancel
          </Link>
          <Button type="submit" disabled={pending}>
            {pending ? "Saving" : task ? "Save changes" : "Assign task"}
          </Button>
        </div>
      </div>
    </form>
  );
}

/** Today plus that many days, as YYYY-MM-DD in local time. */
function daysFromToday(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
