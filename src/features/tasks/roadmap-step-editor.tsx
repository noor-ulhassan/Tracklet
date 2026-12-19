"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Plus, Trash2, X } from "lucide-react";
import { KIND_META } from "@/components/app/bits";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import type { TaskKind } from "@/db/schema";
import type { RoadmapItem } from "@/data/roadmaps";
import { useAction } from "@/lib/use-action";
import { deleteRoadmapStep, saveRoadmapStep } from "@/server/actions/roadmaps";

type Link = { label: string; url: string };

/** "" or a bad value means no estimate; anything else is a whole number of days from 1 to 365. */
function wholeDays(v: string): number | undefined {
  const n = Math.round(Number(v));
  return v.trim() && Number.isFinite(n) && n >= 1 ? Math.min(n, 365) : undefined;
}

/** Kept here so the browser bundle never pulls in the database schema. */
const KINDS = Object.keys(KIND_META) as TaskKind[];

/**
 * Add a step to a roadmap, or edit one. Opens beside the page so the roadmap stays in view.
 * Pass `item` to edit; leave it out to add (optionally into `section`).
 */
export function RoadmapStepEditor({
  roadmapId,
  roadmapTitle,
  sections,
  item,
  section,
  className,
  children,
  onSaved,
  onUseHere,
}: {
  roadmapId: string;
  roadmapTitle: string;
  sections: string[];
  item?: RoadmapItem;
  section?: string;
  className?: string;
  children: ReactNode;
  /** Called with the step as saved to the roadmap. */
  onSaved?: (item: RoadmapItem) => void;
  /** While assigning: keep the changes for this assignment only, without touching the roadmap. */
  onUseHere?: (item: RoadmapItem) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {children}
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="gap-0 overflow-y-auto bg-paper data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
          {open ? (
            <StepForm
              roadmapId={roadmapId}
              roadmapTitle={roadmapTitle}
              sections={sections}
              item={item}
              section={section}
              onSaved={onSaved}
              onUseHere={onUseHere}
              onDone={() => setOpen(false)}
            />
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}

function StepForm({
  roadmapId,
  roadmapTitle,
  sections,
  item,
  section,
  onDone,
  onSaved,
  onUseHere,
}: {
  roadmapId: string;
  roadmapTitle: string;
  sections: string[];
  item?: RoadmapItem;
  section?: string;
  onDone: () => void;
  onSaved?: (item: RoadmapItem) => void;
  onUseHere?: (item: RoadmapItem) => void;
}) {
  const router = useRouter();
  const [pending, act] = useAction();
  const [title, setTitle] = useState(item?.title ?? "");
  const [sectionName, setSectionName] = useState(item?.section ?? section ?? sections[0] ?? "");
  const [kind, setKind] = useState<TaskKind>(item?.kind ?? "course");
  const [pace, setPace] = useState(item?.pace ?? "");
  const [minDays, setMinDays] = useState(item?.minDays != null ? String(item.minDays) : "");
  const [maxDays, setMaxDays] = useState(item?.maxDays != null ? String(item.maxDays) : "");
  const [videoHours, setVideoHours] = useState(item?.videoHours != null ? String(item.videoHours) : "");
  const [brief, setBrief] = useState(item?.brief ?? "");
  const [deliverable, setDeliverable] = useState(item?.deliverable ?? "");
  // Read item once, without optional chains: the React Compiler turns "item?.x" in cached code into "item.x", which crashes when adding a step.
  const startLinks = item ? item.links : [];
  const itemId = item ? item.id : undefined;
  const [links, setLinks] = useState<Link[]>(startLinks.length > 0 ? startLinks : [{ label: "", url: "" }]);
  const listId = `sections-${roadmapId}`;

  function setLink(i: number, patch: Partial<Link>) {
    setLinks((prev) => prev.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  }

  const forAssigning = Boolean(item && onUseHere);

  /** The form as a roadmap step, trimmed the way the server will store it. */
  function current(id: string): RoadmapItem {
    return {
      id,
      section: sectionName.trim(),
      title: title.trim(),
      kind,
      pace: pace.trim() || undefined,
      minDays: wholeDays(minDays),
      maxDays: wholeDays(maxDays),
      videoHours: videoHours.trim() && Number(videoHours) > 0 ? Math.round(Number(videoHours) * 10) / 10 : undefined,
      brief: brief.trim() || undefined,
      deliverable: deliverable.trim() || undefined,
      links: links.filter((l) => l.label.trim() || l.url.trim()).map((l) => ({ label: l.label.trim(), url: l.url.trim() })),
    };
  }

  function keepForAssignment() {
    const next = current(itemId ?? "");
    if (next.title.length < 2) return toast.error("Give the step a title.");
    if (next.minDays && next.maxDays && next.minDays > next.maxDays) {
      [next.minDays, next.maxDays] = [next.maxDays, next.minDays];
    }
    if (next.links.some((l) => !l.label)) return toast.error("Give every link a name.");
    if (next.links.some((l) => !/^https?:\/\/\S+\.\S+/i.test(l.url))) return toast.error("Links need to start with http:// or https://");
    onUseHere!(next);
    toast.success("Changed for this assignment");
    onDone();
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    // The drawer is portalled, but React still bubbles submit to any form it was opened from
    // (the roadmap picker). Stop here so saving a step never assigns tasks by accident.
    e.stopPropagation();
    const values = current(itemId ?? "");
    act(
      () =>
        saveRoadmapStep({
          roadmapId,
          itemId,
          section: values.section,
          title: values.title,
          kind,
          pace: values.pace,
          minDays: values.minDays ?? null,
          maxDays: values.maxDays ?? null,
          videoHours: values.videoHours ?? null,
          brief: values.brief,
          deliverable: values.deliverable,
          links: values.links,
        }),
      {
        onSuccess: (saved) => {
          onSaved?.({ ...values, id: saved.id });
          onDone();
          router.refresh();
        },
      },
    );
  }

  return (
    <form onSubmit={submit} className="flex min-h-full flex-col">
      <SheetHeader className="border-b bg-card px-6 py-5">
        <SheetTitle className="font-heading text-xl">{item ? "Edit step" : "Add a step"}</SheetTitle>
        <SheetDescription>
          {forAssigning
            ? "Change it just for the tasks you are about to assign, or save it to the roadmap for every clan."
            : `${roadmapTitle} roadmap. ${item ? "Tasks already assigned from this step keep what they had." : "Mentors can assign it as soon as you save."}`}
        </SheetDescription>
      </SheetHeader>

      <div className="flex-1 space-y-5 p-6">
        <div className="space-y-2">
          <Label htmlFor="step-title">Title</Label>
          <Input id="step-title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={140} placeholder="e.g. React hooks in depth" />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="step-section">Section</Label>
            <Input id="step-section" list={listId} value={sectionName} onChange={(e) => setSectionName(e.target.value)} required maxLength={80} />
            <datalist id={listId}>
              {sections.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
            <p className="text-xs text-muted-foreground">Pick one or type a new section.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="step-kind">Kind</Label>
            <Select value={kind} onValueChange={(v) => setKind(v as TaskKind)}>
              <SelectTrigger id="step-kind" className="w-full">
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
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Estimated time</legend>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Input
              id="step-min-days"
              aria-label="Shortest, in days"
              type="number"
              inputMode="numeric"
              min={1}
              max={365}
              value={minDays}
              onChange={(e) => setMinDays(e.target.value)}
              className="w-20"
            />
            <span>to</span>
            <Input
              id="step-max-days"
              aria-label="Longest, in days"
              type="number"
              inputMode="numeric"
              min={1}
              max={365}
              value={maxDays}
              onChange={(e) => setMaxDays(e.target.value)}
              className="w-20"
            />
            <span>days</span>
            <span className="mx-1 hidden h-5 w-px bg-border sm:block" aria-hidden />
            <Input
              id="step-video"
              aria-label="Video length, in hours"
              type="number"
              inputMode="decimal"
              min={0}
              step={0.1}
              value={videoHours}
              onChange={(e) => setVideoHours(e.target.value)}
              className="w-20"
            />
            <span>hours of video</span>
          </div>
          <p className="text-xs text-muted-foreground">Mentors push for the lower end. Spaced due dates use it too.</p>
        </fieldset>

        <div className="space-y-2">
          <Label htmlFor="step-pace">Timing note (optional)</Label>
          <Input id="step-pace" value={pace} onChange={(e) => setPace(e.target.value)} maxLength={120} placeholder="e.g. Semester 1 to 2" />
        </div>

        <div className="space-y-2">
          <Label htmlFor="step-brief">What to learn (optional)</Label>
          <Textarea id="step-brief" rows={4} value={brief} onChange={(e) => setBrief(e.target.value)} maxLength={4000} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="step-deliverable">What to hand in (optional)</Label>
          <Textarea id="step-deliverable" rows={2} value={deliverable} onChange={(e) => setDeliverable(e.target.value)} maxLength={600} />
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-ink">Links</legend>
          <ul className="space-y-2">
            {links.map((l, i) => (
              <li key={i} className="flex items-start gap-2">
                <div className="grid flex-1 gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                  <Input aria-label={`Link ${i + 1} name`} placeholder="Name" value={l.label} onChange={(e) => setLink(i, { label: e.target.value })} maxLength={120} />
                  <Input aria-label={`Link ${i + 1} address`} placeholder="https://" type="url" value={l.url} onChange={(e) => setLink(i, { url: e.target.value })} />
                </div>
                <Button type="button" variant="ghost" size="icon" aria-label={`Remove link ${i + 1}`} onClick={() => setLinks((prev) => prev.filter((_, j) => j !== i))}>
                  <X />
                </Button>
              </li>
            ))}
          </ul>
          {links.length < 20 ? (
            <Button type="button" variant="outline" size="sm" onClick={() => setLinks((prev) => [...prev, { label: "", url: "" }])}>
              <Plus /> Add a link
            </Button>
          ) : null}
        </fieldset>
      </div>

      <SheetFooter className="sticky bottom-0 flex-row flex-wrap justify-end border-t bg-card px-6 py-4">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        {forAssigning ? (
          <>
            <Button type="submit" variant="outline" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" /> : null}
              Save to the roadmap
            </Button>
            <Button type="button" onClick={keepForAssignment} disabled={pending}>
              Use for this assignment
            </Button>
          </>
        ) : (
          <Button type="submit" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" /> : null}
            {item ? "Save step" : "Add step"}
          </Button>
        )}
      </SheetFooter>
    </form>
  );
}

/** Delete a roadmap step after a confirmation. */
export function DeleteRoadmapStep({ roadmapId, item, className }: { roadmapId: string; item: RoadmapItem; className?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, act] = useAction();
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        <Trash2 className="size-4" /> Delete
      </button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {item.title}?</AlertDialogTitle>
            <AlertDialogDescription>
              It leaves this roadmap for every clan. Tasks already assigned from it stay with the mentees who have them.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={pending}
              onClick={(e) => {
                e.preventDefault();
                act(() => deleteRoadmapStep(roadmapId, item.id), {
                  onSuccess: () => {
                    setOpen(false);
                    router.refresh();
                  },
                });
              }}
            >
              {pending ? <Loader2 className="animate-spin" /> : null}
              Delete step
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
