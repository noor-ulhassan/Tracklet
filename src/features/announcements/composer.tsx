"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/lib/use-action";
import { postAnnouncement } from "@/server/actions/community";

export function Composer({ clanId, clanName, isAdmin }: { clanId: string; clanName: string; isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button variant="outline" onClick={() => setOpen(true)}>
        <PenLine /> Write an announcement
      </Button>
    );
  }
  return <ComposerForm clanId={clanId} clanName={clanName} isAdmin={isAdmin} onClose={() => setOpen(false)} />;
}

function ComposerForm({
  clanId,
  clanName,
  isAdmin,
  onClose,
}: {
  clanId: string;
  clanName: string;
  isAdmin: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [pending, act] = useAction();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [pinned, setPinned] = useState(false);
  const [audience, setAudience] = useState<"clan" | "all">("clan");

  function submit(e: FormEvent) {
    e.preventDefault();
    act(() => postAnnouncement({ clanId: audience === "all" ? null : clanId, title, body, pinned }), {
      onSuccess: () => {
        onClose();
        router.refresh();
      },
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border bg-card p-5" aria-label="Write an announcement">
      <div className="space-y-1.5">
        <Label htmlFor="post-title">Title</Label>
        <Input id="post-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} required autoFocus />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="post-body">Message</Label>
        <Textarea
          id="post-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={5}
          maxLength={6000}
          required
        />
        <p className="text-xs text-muted-foreground">Leave a blank line between paragraphs. Start lines with a dash for a list.</p>
      </div>

      {isAdmin ? (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-ink">Who sees it</legend>
          <RadioGroup
            value={audience}
            onValueChange={(v) => setAudience(v === "all" ? "all" : "clan")}
            className="gap-2"
          >
            <div className="flex items-center gap-2">
              <RadioGroupItem value="clan" id="aud-clan" />
              <Label htmlFor="aud-clan" className="font-normal">
                This clan ({clanName})
              </Label>
            </div>
            <div className="flex items-center gap-2">
              <RadioGroupItem value="all" id="aud-all" />
              <Label htmlFor="aud-all" className="font-normal">
                Every clan
              </Label>
            </div>
          </RadioGroup>
        </fieldset>
      ) : null}

      <div className="flex items-center gap-2">
        <Checkbox id="post-pin" checked={pinned} onCheckedChange={(v) => setPinned(v === true)} />
        <Label htmlFor="post-pin" className="font-normal">
          Pin to top
        </Label>
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
          Discard
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Posting…" : "Post"}
        </Button>
      </div>
    </form>
  );
}
