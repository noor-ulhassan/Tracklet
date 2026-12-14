"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/lib/use-action";
import { createMeeting, updateMeeting } from "@/server/actions/meetings";

export type MeetingDraft = {
  id: string;
  title: string;
  /** "YYYY-MM-DDTHH:mm" in the clan timezone. */
  startsAt: string;
  durationMinutes: number;
  location: string;
  agenda: string;
};

const DURATIONS = [30, 45, 60, 90, 120];

/** Dialog form for scheduling a session, or editing one when `meeting` is given. */
export function MeetingDialog({
  clanId,
  meeting,
  zone,
  trigger,
}: {
  clanId: string;
  meeting?: MeetingDraft;
  zone: string;
  trigger: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{meeting ? "Edit session" : "Schedule session"}</DialogTitle>
          <DialogDescription>
            {meeting
              ? "Changes show up for everyone in the clan right away."
              : "Everyone in the clan is notified when you schedule it."}
          </DialogDescription>
        </DialogHeader>
        <MeetingFields clanId={clanId} meeting={meeting} zone={zone} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function MeetingFields({
  clanId,
  meeting,
  zone,
  onDone,
}: {
  clanId: string;
  meeting?: MeetingDraft;
  zone: string;
  onDone: () => void;
}) {
  const router = useRouter();
  const [pending, act] = useAction();
  const [title, setTitle] = useState(meeting?.title ?? "");
  const [startsAt, setStartsAt] = useState(meeting?.startsAt ?? "");
  const [duration, setDuration] = useState(String(meeting?.durationMinutes ?? 60));
  const [location, setLocation] = useState(meeting?.location ?? "");
  const [agenda, setAgenda] = useState(meeting?.agenda ?? "");

  const durations = DURATIONS.includes(Number(duration)) ? DURATIONS : [...DURATIONS, Number(duration)].sort((a, b) => a - b);

  function submit(e: FormEvent) {
    e.preventDefault();
    const input = { title, startsAt, durationMinutes: Number(duration), location, agenda };
    act(() => (meeting ? updateMeeting({ ...input, meetingId: meeting.id }) : createMeeting({ ...input, clanId })), {
      onSuccess: () => {
        onDone();
        router.refresh();
      },
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="meeting-title">Title</Label>
        <Input
          id="meeting-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Weekly sync"
          maxLength={120}
          required
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_120px]">
        <div className="space-y-1.5">
          <Label htmlFor="meeting-start">Date and time</Label>
          <Input
            id="meeting-start"
            type="datetime-local"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            aria-describedby="meeting-zone"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="meeting-duration">Length</Label>
          <Select value={duration} onValueChange={setDuration}>
            <SelectTrigger id="meeting-duration" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {durations.map((d) => (
                <SelectItem key={d} value={String(d)}>
                  {d} min
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <p id="meeting-zone" className="-mt-2 text-xs text-muted-foreground">
        {zone}
      </p>

      <div className="space-y-1.5">
        <Label htmlFor="meeting-location">Location</Label>
        <Input
          id="meeting-location"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Meet link or place"
          maxLength={300}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="meeting-agenda">
          Agenda <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Textarea
          id="meeting-agenda"
          value={agenda}
          onChange={(e) => setAgenda(e.target.value)}
          rows={4}
          maxLength={4000}
          placeholder="What you'll cover. Start lines with a dash for a list."
        />
      </div>

      <DialogFooter>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : meeting ? "Save changes" : "Schedule session"}
        </Button>
      </DialogFooter>
    </form>
  );
}
