"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Panel } from "@/components/app/bits";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/lib/use-action";
import { addMenteeNote, deleteMenteeNote } from "@/server/actions/community";

export type NoteItem = {
  id: string;
  body: string;
  author: string;
  /** Pre-formatted on the server. */
  when: string;
  canDelete: boolean;
};

export function PrivateNotes({
  clanId,
  menteeId,
  firstName,
  notes,
}: {
  clanId: string;
  menteeId: string;
  firstName: string;
  notes: NoteItem[];
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [saving, save] = useAction();
  const [deleting, remove] = useAction();

  return (
    <Panel title="Private notes">
      <div className="space-y-3 border-b px-5 py-4">
        <p className="text-sm text-muted-foreground">Only mentors can see these notes.</p>
        <div className="grid gap-1.5">
          <Label htmlFor="note-body" className="sr-only">
            Note about {firstName}
          </Label>
          <Textarea
            id="note-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            placeholder={`What should the next mentor know about ${firstName}?`}
          />
        </div>
        <Button
          disabled={saving || body.trim().length < 2}
          onClick={() =>
            save(() => addMenteeNote({ clanId, menteeId, body }), {
              onSuccess: () => {
                setBody("");
                router.refresh();
              },
            })
          }
        >
          {saving ? "Saving" : "Save note"}
        </Button>
      </div>

      {notes.length === 0 ? (
        <p className="px-5 py-4 text-sm text-muted-foreground">No notes about {firstName} yet.</p>
      ) : (
        <ul className="divide-y">
          {notes.map((n) => (
            <li key={n.id} className="flex items-start gap-3 px-5 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="text-sm whitespace-pre-line text-ink/90">{n.body}</p>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {n.author} · {n.when}
                </p>
              </div>
              {n.canDelete ? (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled={deleting}
                  aria-label="Delete note"
                  onClick={() => remove(() => deleteMenteeNote(n.id), { onSuccess: () => router.refresh() })}
                >
                  <Trash2 />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
