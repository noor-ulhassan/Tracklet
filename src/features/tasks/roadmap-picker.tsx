"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, Check, ChevronDown, ExternalLink, Pencil, Plus, Undo2 } from "lucide-react";
import { formatDays } from "@/lib/estimate";
import { RoadmapDetails } from "@/components/app/roadmap-details";
import { KIND_META, Panel } from "@/components/app/bits";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { Roadmap, RoadmapItem } from "@/data/roadmaps";
import { RoadmapStepEditor } from "./roadmap-step-editor";
import { useAction } from "@/lib/use-action";
import { cn } from "@/lib/utils";
import { assignFromRoadmap } from "@/server/actions/tasks";
import { navigate } from "@/components/app/nav-progress";

type Audience = "clan" | "selected";

export function RoadmapPicker({
  clanId,
  roadmaps: initialRoadmaps,
  mentees,
  assigned,
  given,
  presetMenteeId,
  onDone,
}: {
  clanId: string;
  roadmaps: Roadmap[];
  mentees: { id: string; name: string }[];
  /** "roadmap/item" refs already assigned to the whole clan. */
  assigned: string[];
  /** ref -> mentee ids who already have that item. */
  given: Record<string, string[]>;
  presetMenteeId?: string;
  /** Called after the tasks are saved. Without it the page goes back to the task list. */
  onDone?: () => void;
}) {
  const router = useRouter();
  // Local copy so steps edited or added here show at once, without reloading the page.
  const [roadmaps, setRoadmaps] = useState(initialRoadmaps);
  // Steps reworded for this assignment only, by "roadmap/item".
  const [overrides, setOverrides] = useState<Record<string, RoadmapItem>>({});
  const [pending, act] = useAction();
  const [roadmapId, setRoadmapId] = useState(roadmaps[0].id);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [audience, setAudience] = useState<Audience>(presetMenteeId ? "selected" : "clan");
  const [picked, setPicked] = useState<Set<string>>(new Set(presetMenteeId ? [presetMenteeId] : []));
  const [dueDate, setDueDate] = useState("");
  const [schedule, setSchedule] = useState<"spaced" | "same" | "none">("spaced");
  const [points, setPoints] = useState("10");
  const done = useMemo(() => new Set(assigned), [assigned]);

  const roadmap = roadmaps.find((r) => r.id === roadmapId) ?? roadmaps[0];
  const sections = useMemo(() => {
    const map = new Map<string, Roadmap["items"]>();
    for (const item of roadmap.items) map.set(item.section, [...(map.get(item.section) ?? []), item]);
    return [...map.entries()];
  }, [roadmap]);

  const refOf = (itemId: string) => `${roadmap.id}/${itemId}`;
  /** True when everyone this would go to already has the item. */
  const hasIt = (ref: string) => {
    if (audience === "clan") return done.has(ref);
    if (done.has(ref)) return true;
    return picked.size > 0 && [...picked].every((id) => given[ref]?.includes(id));
  };
  const hasItLabel = audience === "clan" ? "Assigned to the clan" : picked.size === 1 ? "Already assigned to them" : "Already assigned";
  const countIn = (r: Roadmap) => r.items.filter((i) => chosen.has(`${r.id}/${i.id}`)).length;

  function flip(set: Set<string>, key: string, on: boolean) {
    const next = new Set(set);
    if (on) next.add(key);
    else next.delete(key);
    return next;
  }

  function toggleSection(items: Roadmap["items"]) {
    const open = items.filter((i) => !hasIt(refOf(i.id)));
    const all = open.every((i) => chosen.has(refOf(i.id)));
    setChosen((prev) => {
      const next = new Set(prev);
      for (const i of open) {
        if (all) next.delete(refOf(i.id));
        else next.add(refOf(i.id));
      }
      return next;
    });
  }

  function saveToRoadmap(roadmapId: string, saved: RoadmapItem) {
    const ref = `${roadmapId}/${saved.id}`;
    setRoadmaps((prev) =>
      prev.map((r) => {
        if (r.id !== roadmapId) return r;
        const exists = r.items.some((i) => i.id === saved.id);
        return { ...r, items: exists ? r.items.map((i) => (i.id === saved.id ? saved : i)) : [...r.items, saved] };
      }),
    );
    setOverrides((prev) => {
      const next = { ...prev };
      delete next[ref];
      return next;
    });
    setChosen((prev) => new Set(prev).add(ref));
  }

  function keepForAssignment(ref: string, edited: RoadmapItem) {
    setOverrides((prev) => ({ ...prev, [ref]: edited }));
    setChosen((prev) => new Set(prev).add(ref));
  }

  /** The picked steps in roadmap order, with this assignment's changes applied. */
  const pickedItems = roadmaps.flatMap((r) =>
    r.items.filter((i) => chosen.has(`${r.id}/${i.id}`)).map((i) => overrides[`${r.id}/${i.id}`] ?? i),
  );
  const totalMin = pickedItems.reduce((sum, i) => sum + (i.minDays ?? i.maxDays ?? 0), 0);
  const totalMax = pickedItems.reduce((sum, i) => sum + (i.maxDays ?? i.minDays ?? 0), 0);
  const total = formatDays(totalMin || null, totalMax || null);
  const unestimated = pickedItems.filter((i) => i.minDays == null && i.maxDays == null).length;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    act(
      () =>
        assignFromRoadmap({
          clanId,
          refs: [...chosen],
          overrides: Object.fromEntries(
            [...chosen]
              .filter((ref) => overrides[ref])
              .map((ref) => {
                const o = overrides[ref];
                return [
                  ref,
                  {
                    title: o.title,
                    kind: o.kind,
                    pace: o.pace,
                    minDays: o.minDays ?? null,
                    maxDays: o.maxDays ?? null,
                    videoHours: o.videoHours ?? null,
                    brief: o.brief,
                    deliverable: o.deliverable,
                    links: o.links,
                  },
                ];
              }),
          ),
          dueDate: schedule === "same" ? dueDate || undefined : undefined,
          schedule: schedule === "same" && !dueDate ? "none" : schedule,
          points: Number(points),
          audience,
          menteeIds: audience === "selected" ? [...picked] : [],
        }),
      { onSuccess: () => (onDone ? onDone() : navigate(router, "/tasks")) },
    );
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <p className="rounded-xl bg-pine-wash px-4 py-3 text-sm text-pine-deep">
        Choose the pace for each mentee and give tasks that match where they are right now. When in doubt, pick the lower bound.
      </p>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Roadmaps">
        {roadmaps.map((r) => {
          const n = countIn(r);
          return (
            <button
              key={r.id}
              type="button"
              role="tab"
              aria-selected={r.id === roadmapId}
              onClick={() => setRoadmapId(r.id)}
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-lg border px-3.5 text-sm font-medium transition-colors",
                r.id === roadmapId ? "border-pine bg-pine text-primary-foreground" : "bg-card text-ink hover:bg-muted",
              )}
            >
              {r.title}
              {n > 0 ? (
                <span
                  className={cn(
                    "grid min-w-5 place-items-center rounded-full px-1.5 text-xs tabular",
                    r.id === roadmapId ? "bg-white/20" : "bg-pine-wash text-pine-deep",
                  )}
                >
                  {n}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <p className="-mt-3 text-sm text-muted-foreground">{roadmap.summary}</p>

      <div className="space-y-5">
        {sections.map(([section, items]) => {
          const open = items.filter((i) => !hasIt(refOf(i.id)));
          const all = open.length > 0 && open.every((i) => chosen.has(refOf(i.id)));
          return (
            <Panel
              key={section}
              title={section}
              action={
                <span className="flex items-center gap-3">
                  <RoadmapStepEditor
                    roadmapId={roadmap.id}
                    roadmapTitle={roadmap.title}
                    sections={sections.map(([name]) => name)}
                    section={section}
                    onSaved={(saved) => saveToRoadmap(roadmap.id, saved)}
                    className="inline-flex items-center gap-1 text-sm font-medium text-pine hover:underline"
                  >
                    <Plus className="size-3.5" /> Add a step
                  </RoadmapStepEditor>
                  {open.length > 1 ? (
                    <button type="button" onClick={() => toggleSection(items)} className="text-sm font-medium text-pine hover:underline">
                      {all ? "Clear section" : "Select all"}
                    </button>
                  ) : null}
                </span>
              }
            >
              <ul className="divide-y">
                {items.map((base) => {
                  const ref = refOf(base.id);
                  const edited = overrides[ref];
                  const item = edited ?? base;
                  const already = hasIt(ref);
                  const Icon = KIND_META[item.kind].icon;
                  return (
                    <li key={base.id}>
                      <div className="flex items-start">
                      <label
                        className={cn(
                          "flex min-w-0 flex-1 items-start gap-3 py-3.5 pl-5",
                          already ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-muted/50",
                        )}
                      >
                        <Checkbox
                          className="mt-0.5"
                          disabled={already}
                          checked={chosen.has(ref)}
                          onCheckedChange={(v) => setChosen((prev) => flip(prev, ref, v === true))}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="font-medium text-ink">{item.title}</span>
                            {already ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-mint px-2 py-0.5 text-xs font-medium text-mint-ink">
                                <Check className="size-3" /> {hasItLabel}
                              </span>
                            ) : null}
                            {edited ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-iris px-2 py-0.5 text-xs font-medium text-iris-ink">
                                <Pencil className="size-3" /> Changed for this assignment
                              </span>
                            ) : null}
                          </span>
                          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                              <Icon className="size-3.5" /> {KIND_META[item.kind].label}
                            </span>
                            {formatDays(item.minDays, item.maxDays) ? (
                              <span className="inline-flex items-center gap-1.5">
                                <CalendarClock className="size-3.5" /> {formatDays(item.minDays, item.maxDays)}
                              </span>
                            ) : null}
                            {item.videoHours ? <span>{formatHours(item.videoHours)} of video</span> : null}
                            {item.links.length > 0 ? (
                              <span className="inline-flex items-center gap-1">
                                <ExternalLink className="size-3" /> {item.links.length} {item.links.length === 1 ? "link" : "links"}
                              </span>
                            ) : null}
                          </span>
                          {item.brief && !expanded.has(ref) ? (
                            <span className="mt-1.5 line-clamp-2 text-sm whitespace-pre-line text-muted-foreground">{item.brief}</span>
                          ) : null}
                        </span>
                      </label>
                      <div className="my-2.5 mr-2.5 flex shrink-0 items-center">
                      {edited ? (
                        <button
                          type="button"
                          onClick={() =>
                            setOverrides((prev) => {
                              const next = { ...prev };
                              delete next[ref];
                              return next;
                            })
                          }
                          className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-ink"
                          aria-label={`Undo changes to ${base.title}`}
                        >
                          <Undo2 className="size-4" /> <span className="hidden sm:inline">Undo</span>
                        </button>
                      ) : null}
                      <RoadmapStepEditor
                        roadmapId={roadmap.id}
                        roadmapTitle={roadmap.title}
                        sections={sections.map(([name]) => name)}
                        item={item}
                        onUseHere={(next) => keepForAssignment(ref, next)}
                        onSaved={(saved) => saveToRoadmap(roadmap.id, saved)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-ink"
                      >
                        <Pencil className="size-3.5" /> <span className="hidden sm:inline">Edit</span>
                      </RoadmapStepEditor>
                      <button
                        type="button"
                        aria-expanded={expanded.has(ref)}
                        aria-controls={`details-${ref}`}
                        onClick={() => setExpanded((prev) => flip(prev, ref, !prev.has(ref)))}
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-ink"
                      >
                        <span className="hidden sm:inline">{expanded.has(ref) ? "Hide" : "What's included"}</span>
                        <ChevronDown className={cn("size-4 transition-transform", expanded.has(ref) && "rotate-180")} />
                      </button>
                      </div>
                      </div>
                      {expanded.has(ref) ? (
                        <div id={`details-${ref}`} className="mx-5 mb-4 ml-12 rounded-xl border bg-paper/60 p-4">
                          <RoadmapDetails item={item} />
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </Panel>
          );
        })}
      </div>

      <Panel title="Who gets these tasks" bodyClassName="space-y-5 p-5 sm:p-6">
        <RadioGroup value={audience} onValueChange={(v) => setAudience(v as Audience)} className="gap-3">
          <div className="flex items-start gap-3">
            <RadioGroupItem id="r-aud-clan" value="clan" className="mt-0.5" />
            <Label htmlFor="r-aud-clan" className="block cursor-pointer font-medium">
              Everyone in the clan
              <span className="mt-0.5 block text-sm font-normal text-muted-foreground">
                Includes mentees who join later.
              </span>
            </Label>
          </div>
          <div className="flex items-start gap-3">
            <RadioGroupItem id="r-aud-selected" value="selected" className="mt-0.5" />
            <Label htmlFor="r-aud-selected" className="block cursor-pointer font-medium">
              Only some mentees
              <span className="mt-0.5 block text-sm font-normal text-muted-foreground">
                Use this to match tasks to where each person is.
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
              <ul className="max-h-64 divide-y overflow-y-auto">
                {mentees.map((m) => (
                  <li key={m.id}>
                    <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5 text-sm hover:bg-muted/60">
                      <Checkbox checked={picked.has(m.id)} onCheckedChange={(v) => setPicked((p) => flip(p, m.id, v === true))} />
                      <span className="text-ink">{m.name}</span>
                    </label>
                  </li>
                ))}
              </ul>
              <p className="border-t px-4 py-2 text-xs text-muted-foreground tabular">{picked.size} selected</p>
            </fieldset>
          )
        ) : null}

        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">Due dates</legend>
          <RadioGroup value={schedule} onValueChange={(v) => setSchedule(v as typeof schedule)} className="gap-3">
            <div className="flex items-start gap-3">
              <RadioGroupItem id="r-s-spaced" value="spaced" className="mt-0.5" />
              <Label htmlFor="r-s-spaced" className="block cursor-pointer font-medium">
                One after another, from the estimates
                <span className="mt-0.5 block text-sm font-normal text-muted-foreground">
                  Each task is due after the one before it, using the lower end of its estimate.
                  {schedule === "spaced" && totalMin > 0 ? ` The last one is due ${formatDue(totalMin)}.` : ""}
                </span>
              </Label>
            </div>
            <div className="flex items-start gap-3">
              <RadioGroupItem id="r-s-same" value="same" className="mt-0.5" />
              <Label htmlFor="r-s-same" className="block cursor-pointer font-medium">
                The same date for all
              </Label>
            </div>
            {schedule === "same" ? (
              <div className="ml-7 max-w-56">
                <Input id="r-due" type="date" aria-label="Due date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </div>
            ) : null}
            <div className="flex items-start gap-3">
              <RadioGroupItem id="r-s-none" value="none" className="mt-0.5" />
              <Label htmlFor="r-s-none" className="block cursor-pointer font-medium">
                No due date for now
              </Label>
            </div>
          </RadioGroup>
          {schedule === "spaced" && unestimated > 0 ? (
            <p className="text-xs text-muted-foreground">
              {unestimated === 1 ? "One task has" : `${unestimated} tasks have`} no estimate, so {unestimated === 1 ? "it gets" : "they get"} no due date. Use Edit to add one.
            </p>
          ) : null}
        </fieldset>

        <div className="max-w-56 space-y-2">
          <Label htmlFor="r-points">Points for each task</Label>
          <Input id="r-points" type="number" min={0} max={1000} value={points} onChange={(e) => setPoints(e.target.value)} />
        </div>
      </Panel>

      <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card px-5 py-3 shadow-[0_8px_30px_-12px_rgba(14,60,50,0.25)]">
        <p className="text-sm text-muted-foreground tabular">
          {chosen.size === 0 ? "Nothing picked yet." : `${chosen.size} ${chosen.size === 1 ? "task" : "tasks"} picked`}
          {chosen.size > 0 && total ? <span className="text-ink">, about {total} in all</span> : null}
        </p>
        <div className="flex items-center gap-2">
          {onDone ? null : (
            <Link href="/tasks" className="inline-flex h-9 items-center rounded-lg px-3 text-sm text-muted-foreground hover:text-ink">
              Cancel
            </Link>
          )}
          <Button type="submit" disabled={pending || chosen.size === 0 || (audience === "selected" && picked.size === 0)}>
            {pending ? "Assigning…" : chosen.size === 0 ? "Assign tasks" : `Assign ${chosen.size} ${chosen.size === 1 ? "task" : "tasks"}`}
          </Button>
        </div>
      </div>
    </form>
  );
}

/** "12.4" -> "12.5 h", "0.4" -> "25 min". */
function formatHours(h: number) {
  if (h < 1) return `${Math.max(5, Math.round((h * 60) / 5) * 5)} min`;
  const r = Math.round(h * 2) / 2;
  return `${r % 1 === 0 ? r.toFixed(0) : r} h`;
}

/** The date that many days from today, as "Mon, 22 Dec". */
function formatDue(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}
