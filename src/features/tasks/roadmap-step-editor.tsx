"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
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
}: {
  roadmapId: string;
  roadmapTitle: string;
  sections: string[];
  item?: RoadmapItem;
  section?: string;
  className?: string;
  children: ReactNode;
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
}: {
  roadmapId: string;
  roadmapTitle: string;
  sections: string[];
  item?: RoadmapItem;
  section?: string;
  onDone: () => void;
}) {
  const router = useRouter();
  const [pending, act] = useAction();
  const [title, setTitle] = useState(item?.title ?? "");
  const [sectionName, setSectionName] = useState(item?.section ?? section ?? sections[0] ?? "");
  const [kind, setKind] = useState<TaskKind>(item?.kind ?? "course");
  const [pace, setPace] = useState(item?.pace ?? "");
  const [brief, setBrief] = useState(item?.brief ?? "");
  const [deliverable, setDeliverable] = useState(item?.deliverable ?? "");
  const [links, setLinks] = useState<Link[]>(item?.links.length ? item.links : [{ label: "", url: "" }]);
  const listId = `sections-${roadmapId}`;

  function setLink(i: number, patch: Partial<Link>) {
    setLinks((prev) => prev.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    act(
      () =>
        saveRoadmapStep({
          roadmapId,
          itemId: item?.id,
          section: sectionName,
          title,
          kind,
          pace,
          brief,
          deliverable,
          links: links.filter((l) => l.label.trim() || l.url.trim()),
        }),
      {
        onSuccess: () => {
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
          {roadmapTitle} roadmap. {item ? "Tasks already assigned from this step keep what they had." : "Mentors can assign it as soon as you save."}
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

        <div className="space-y-2">
          <Label htmlFor="step-pace">Suggested pace (optional)</Label>
          <Input id="step-pace" value={pace} onChange={(e) => setPace(e.target.value)} maxLength={80} placeholder="e.g. 7 to 15 days" />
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

      <SheetFooter className="sticky bottom-0 flex-row justify-end border-t bg-card px-6 py-4">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : null}
          {item ? "Save step" : "Add step"}
        </Button>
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
