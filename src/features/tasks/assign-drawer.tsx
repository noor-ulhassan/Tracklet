"use client";

import { useRef, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { Roadmap } from "@/data/roadmaps";
import { cn } from "@/lib/utils";
import dynamic from "next/dynamic";

// The forms only load when the drawer opens, so pages with an "Assign" button stay light.
const Spinner = () => (
  <div className="grid place-items-center py-16 text-muted-foreground" role="status">
    <Loader2 className="size-5 animate-spin" />
    <span className="sr-only">Loading</span>
  </div>
);
const RoadmapPicker = dynamic(() => import("./roadmap-picker").then((m) => m.RoadmapPicker), { loading: Spinner });
const TaskForm = dynamic(() => import("./task-form").then((m) => m.TaskForm), { loading: Spinner });

type Data = {
  clanId: string;
  mentees: { id: string; name: string }[];
  assigned: string[];
  given: Record<string, string[]>;
  roadmaps: Roadmap[];
};

/**
 * Assign work without leaving the page you are on. Opens beside the page, from a
 * roadmap or from scratch, and closes itself once the tasks are out.
 */
export function AssignDrawer({
  children,
  className,
  menteeId,
  menteeName,
  startOn = "roadmap",
}: {
  /** What the opening button shows, and how it is styled. */
  children: ReactNode;
  className?: string;
  menteeId?: string;
  menteeName?: string;
  startOn?: "roadmap" | "own";
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"roadmap" | "own">(startOn);
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);

  const loadedAt = useRef(0);

  /** Starts as soon as someone reaches for the button, so the drawer opens ready. */
  function prepare() {
    if (Date.now() - loadedAt.current < 20_000) return;
    loadedAt.current = Date.now();
    setFailed(false);
    void (startOn === "roadmap" ? import("./roadmap-picker") : import("./task-form")).catch(() => null);
    fetch("/api/assign-data")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: Data) => setData(d))
      .catch(() => {
        loadedAt.current = 0;
        setFailed(true);
      });
  }

  function done() {
    // What each mentee has just changed, so load it again next time.
    loadedAt.current = 0;
    setOpen(false);
  }

  const tabClass = (on: boolean) =>
    cn(
      "inline-flex h-9 flex-1 items-center justify-center rounded-lg px-3.5 text-sm font-medium transition-colors",
      on ? "bg-pine text-white shadow-sm" : "text-muted-foreground hover:text-ink",
    );

  return (
    <>
      <button
        type="button"
        className={className}
        onPointerEnter={prepare}
        onFocus={prepare}
        onClick={() => {
          prepare();
          setOpen(true);
        }}
      >
        {children}
      </button>
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="right" className="gap-0 overflow-y-auto bg-paper data-[side=right]:w-full data-[side=right]:sm:max-w-2xl">
        <SheetHeader className="border-b bg-card px-6 py-5">
          <SheetTitle className="font-heading text-xl">{menteeName ? `Assign work to ${menteeName}` : "Assign work"}</SheetTitle>
          <SheetDescription>
            {menteeName ? "They see it in their task list as soon as you save." : "Pick the tasks, then who gets them."}
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-5 p-6">
          <div className="flex gap-1 rounded-xl border bg-card p-1" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "roadmap"} onClick={() => setTab("roadmap")} className={tabClass(tab === "roadmap")}>
              From a roadmap
            </button>
            <button type="button" role="tab" aria-selected={tab === "own"} onClick={() => setTab("own")} className={tabClass(tab === "own")}>
              Write your own
            </button>
          </div>
          {failed && !data ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-coral px-4 py-3 text-sm text-coral-ink" role="alert">
              Couldn&apos;t load your clan. Check your connection.
              <Button type="button" variant="outline" size="sm" onClick={prepare}>
                Try again
              </Button>
            </div>
          ) : !data ? (
            <div className="grid place-items-center py-16 text-muted-foreground" role="status">
              <Loader2 className="size-5 animate-spin" />
              <span className="sr-only">Loading</span>
            </div>
          ) : tab === "roadmap" ? (
            <RoadmapPicker
              key={`${menteeId ?? "all"}`}
              clanId={data.clanId}
              roadmaps={data.roadmaps}
              mentees={data.mentees}
              assigned={data.assigned}
              given={data.given}
              presetMenteeId={menteeId}
              onDone={done}
            />
          ) : (
            <TaskForm clanId={data.clanId} mentees={data.mentees} presetMenteeId={menteeId} onDone={done} />
          )}
        </div>
      </SheetContent>
    </Sheet>
    </>
  );
}
