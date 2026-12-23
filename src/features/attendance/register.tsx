"use client";

import { useMemo, useState } from "react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Avatar } from "@/components/app/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AttendanceStatus } from "@/db/schema";
import { useAction } from "@/lib/use-action";
import { cn } from "@/lib/utils";
import { markAttendance } from "@/server/actions/meetings";
import { ATTENDANCE_LABEL, ATTENDANCE_ORDER, ATTENDANCE_TONE } from "./status";

export type RegisterPerson = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  status: AttendanceStatus | null;
  note: string;
};

type Entry = { status: AttendanceStatus | null; note: string };
type EntryMap = Record<string, Entry>;

function toMap(people: RegisterPerson[]): EntryMap {
  return Object.fromEntries(people.map((p) => [p.id, { status: p.status, note: p.note }]));
}

/** Someone can join the clan while this page is open, so a person may not have an entry yet. */
function entryOf(map: EntryMap, p: RegisterPerson): Entry {
  return map[p.id] ?? { status: p.status, note: p.note };
}

export function Register({ meetingId, people }: { meetingId: string; people: RegisterPerson[] }) {
  const [pending, act] = useAction();
  const [saved, setSaved] = useState<EntryMap>(() => toMap(people));
  const [entries, setEntries] = useState<EntryMap>(() => toMap(people));
  const [openNotes, setOpenNotes] = useState<Set<string>>(
    () => new Set(people.filter((p) => p.note).map((p) => p.id)),
  );

  const dirty = useMemo(
    () => people.some((p) => {
      const now = entryOf(entries, p);
      const before = entryOf(saved, p);
      return now.status !== before.status || now.note.trim() !== before.note.trim();
    }),
    [people, entries, saved],
  );

  const tally = useMemo(() => {
    const t = { present: 0, late: 0, excused: 0, absent: 0, unmarked: 0 };
    for (const p of people) {
      const s = entryOf(entries, p).status;
      if (s) t[s]++;
      else t.unmarked++;
    }
    return t;
  }, [people, entries]);

  function setStatus(id: string, status: AttendanceStatus | null) {
    setEntries((prev) => ({ ...prev, [id]: { status, note: status ? (prev[id]?.note ?? "") : "" } }));
    if (!status) setOpenNotes((prev) => new Set([...prev].filter((x) => x !== id)));
  }
  function setNote(id: string, note: string) {
    setEntries((prev) => ({ ...prev, [id]: { status: prev[id]?.status ?? null, note } }));
  }
  function markAllPresent() {
    setEntries((prev) =>
      Object.fromEntries(
        people.map((p) => {
          const e = entryOf(prev, p);
          return [p.id, e.status ? e : { ...e, status: "present" as const }];
        }),
      ),
    );
  }

  function save() {
    act(
      () =>
        markAttendance({
          meetingId,
          entries: people.map((p) => ({
            userId: p.id,
            status: entryOf(entries, p).status,
            note: entryOf(entries, p).status ? entryOf(entries, p).note.trim() : "",
          })),
        }),
      {
        onSuccess: () => {
          setSaved(entries);
        },
      },
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b px-4 py-3 sm:px-5">
        <ul className="flex flex-wrap items-center gap-1.5" aria-label="Register so far">
          {ATTENDANCE_ORDER.map((s) => (
            <li
              key={s}
              className={cn("inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-xs font-medium", ATTENDANCE_TONE[s])}
            >
              <span className="tabular">{tally[s]}</span> {ATTENDANCE_LABEL[s].toLowerCase()}
            </li>
          ))}
          <li className="inline-flex h-6 items-center gap-1 rounded-full bg-muted px-2.5 text-xs font-medium text-muted-foreground">
            <span className="tabular">{tally.unmarked}</span> not marked
          </li>
        </ul>
        <Button variant="outline" size="sm" onClick={markAllPresent} disabled={tally.unmarked === 0}>
          Mark everyone present
        </Button>
      </div>

      <ul className="divide-y">
        {people.map((p) => {
          const e = entryOf(entries, p);
          const showNote = openNotes.has(p.id);
          return (
            <li key={p.id} className="px-4 py-3.5 sm:px-5">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                <div className="flex min-w-0 flex-1 items-center gap-3 basis-48">
                  <Avatar name={p.name} image={p.image} />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{p.name}</p>
                    {e.status && !showNote ? (
                      <button
                        type="button"
                        onClick={() => setOpenNotes((prev) => new Set(prev).add(p.id))}
                        className="rounded text-xs text-pine hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                      >
                        Add note
                      </button>
                    ) : null}
                  </div>
                </div>
                <Segmented name={p.name} value={e.status} onChange={(s) => setStatus(p.id, s)} />
              </div>
              {showNote && e.status ? (
                <div className="mt-2.5 flex items-center gap-2 sm:pl-11">
                  <Input
                    value={e.note}
                    onChange={(ev) => setNote(p.id, ev.target.value)}
                    maxLength={300}
                    placeholder="Note, for example left early"
                    aria-label={`Note for ${p.name}`}
                    className="h-8 text-sm"
                  />
                  <Button variant="ghost" size="sm" onClick={() => setStatus(p.id, null)}>
                    Clear mark
                  </Button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      <div className="sticky bottom-0 z-10 flex items-center justify-between gap-3 rounded-b-2xl border-t bg-card/95 px-4 py-3 backdrop-blur sm:px-5">
        <p className={cn("text-sm", dirty ? "font-medium text-ink" : "text-muted-foreground")} aria-live="polite">
          {dirty ? "Unsaved changes" : tally.unmarked === people.length ? "Nobody marked yet" : "All changes saved"}
        </p>
        <Button onClick={save} disabled={pending || !dirty}>
          {pending ? "Saving…" : "Save attendance"}
        </Button>
      </div>
    </div>
  );
}

function Segmented({
  name,
  value,
  onChange,
}: {
  name: string;
  value: AttendanceStatus | null;
  onChange: (value: AttendanceStatus) => void;
}) {
  return (
    <RadioGroupPrimitive.Root
      value={value ?? ""}
      onValueChange={(v) => onChange(v as AttendanceStatus)}
      orientation="horizontal"
      aria-label={`Attendance for ${name}`}
      className="grid w-full grid-cols-4 gap-0.5 rounded-lg border bg-muted/50 p-0.5 sm:w-auto sm:min-w-[19rem]"
    >
      {ATTENDANCE_ORDER.map((s) => (
        <RadioGroupPrimitive.Item
          key={s}
          value={s}
          className={cn(
            "h-9 rounded-md px-1 text-[0.8rem] font-medium text-muted-foreground outline-none transition-colors hover:bg-card",
            "focus-visible:ring-3 focus-visible:ring-ring/50",
            "data-[state=checked]:shadow-none",
            value === s && ATTENDANCE_TONE[s],
            value === s && "hover:brightness-95",
          )}
        >
          {ATTENDANCE_LABEL[s]}
        </RadioGroupPrimitive.Item>
      ))}
    </RadioGroupPrimitive.Root>
  );
}
