"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/lib/use-action";
import { inviteToClan, type InviteOutcome } from "@/server/actions/members";
import { CopyLinkButton } from "./copy-link";

type Role = "mentee" | "mentor";

export function AddPeopleDialog({ clanId, variant = "default" }: { clanId: string; variant?: "default" | "outline" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [emails, setEmails] = useState("");
  const [role, setRole] = useState<Role>("mentee");
  const [outcome, setOutcome] = useState<InviteOutcome | null>(null);
  const [pending, act] = useAction();

  function reset() {
    setEmails("");
    setOutcome(null);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    act(() => inviteToClan({ clanId, emails, role }), {
      silent: true,
      onSuccess: (data) => {
        setOutcome(data);
        router.refresh();
      },
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button variant={variant}>
          <UserPlus /> Add people
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add people to this clan</DialogTitle>
          <DialogDescription>
            People who already have an account join right away. Everyone else gets an invite link.
          </DialogDescription>
        </DialogHeader>

        {outcome ? (
          <Outcome outcome={outcome} onAddMore={reset} onDone={() => setOpen(false)} />
        ) : (
          <form onSubmit={submit} className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="add-emails">Email addresses</Label>
              <Textarea
                id="add-emails"
                value={emails}
                onChange={(e) => setEmails(e.target.value)}
                rows={5}
                placeholder="sara@example.com, bilal@example.com"
                aria-describedby="add-emails-hint"
                required
              />
              <p id="add-emails-hint" className="text-xs text-muted-foreground">
                Paste emails separated by commas or new lines.
              </p>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="add-role">Join as</Label>
              <Select value={role} onValueChange={(v) => setRole(v as Role)}>
                <SelectTrigger id="add-role" className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mentee">Mentee</SelectItem>
                  <SelectItem value="mentor">Mentor</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="submit" disabled={pending || !emails.trim()}>
                {pending ? "Adding" : "Add to clan"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Outcome({
  outcome,
  onAddMore,
  onDone,
}: {
  outcome: InviteOutcome;
  onAddMore: () => void;
  onDone: () => void;
}) {
  const nothing =
    outcome.added.length + outcome.invited.length + outcome.alreadyIn.length + outcome.invalid.length === 0;
  return (
    <div className="grid gap-4">
      <div className="max-h-[50vh] space-y-4 overflow-y-auto pr-1">
        {outcome.added.length > 0 ? (
          <Group title={`Joined right away (${outcome.added.length})`} hint="They already had accounts.">
            {outcome.added.map((email) => (
              <li key={email} className="break-all">
                {email}
              </li>
            ))}
          </Group>
        ) : null}

        {outcome.invited.length > 0 ? (
          <Group title={`Invited (${outcome.invited.length})`}>
            {outcome.invited.map((i) => (
              <li key={i.email} className="flex items-center justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate">{i.email}</span>
                  <span className="block text-xs text-muted-foreground">
                    {i.emailed ? "Emailed" : "Share this link with them"}
                  </span>
                </span>
                <CopyLinkButton link={i.link} />
              </li>
            ))}
          </Group>
        ) : null}

        {outcome.alreadyIn.length > 0 ? (
          <Group title={`Already in this clan (${outcome.alreadyIn.length})`}>
            {outcome.alreadyIn.map((email) => (
              <li key={email} className="break-all">
                {email}
              </li>
            ))}
          </Group>
        ) : null}

        {outcome.invalid.length > 0 ? (
          <Group title={`Not valid email addresses (${outcome.invalid.length})`} hint="Check the spelling and add them again.">
            {outcome.invalid.map((email) => (
              <li key={email} className="break-all text-late">
                {email}
              </li>
            ))}
          </Group>
        ) : null}

        {nothing ? <p className="text-sm text-muted-foreground">Nobody was added.</p> : null}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onAddMore}>
          Add more people
        </Button>
        <Button onClick={onDone}>Done</Button>
      </DialogFooter>
    </div>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="text-sm font-medium text-ink">{title}</h3>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      <ul className="mt-2 space-y-2 text-sm">{children}</ul>
    </section>
  );
}
