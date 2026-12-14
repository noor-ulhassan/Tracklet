"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Plus } from "lucide-react";
import { EmptyState, Panel } from "@/components/app/bits";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/lib/use-action";
import { createClan, setClanArchived, updateClan } from "@/server/actions/clans";

export type ClanRow = {
  id: string;
  name: string;
  track: string | null;
  description: string | null;
  archived: boolean;
  mentors: number;
  mentees: number;
};

export function ClansPanel({ clans }: { clans: ClanRow[] }) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ClanRow | null>(null);

  return (
    <>
      <Panel
        title="Clans"
        action={
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus /> New clan
          </Button>
        }
      >
        {clans.length === 0 ? (
          <EmptyState
            title="No clans yet"
            action={<Button onClick={() => setCreating(true)}>New clan</Button>}
          >
            Create the first clan, then add its mentors and mentees.
          </EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-2/5 pl-5">Clan</TableHead>
                <TableHead className="hidden sm:table-cell">Track</TableHead>
                <TableHead className="text-right">Mentors</TableHead>
                <TableHead className="text-right">Mentees</TableHead>
                <TableHead className="w-12 pr-5">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clans.map((c) => (
                <ClanTableRow key={c.id} clan={c} onEdit={() => setEditing(c)} />
              ))}
            </TableBody>
          </Table>
        )}
        <p className="border-t px-5 py-3 text-sm text-muted-foreground">
          To add mentors to a clan, switch to it in the sidebar and use Add people on the Mentees page.
        </p>
      </Panel>

      <ClanDialog mode="create" open={creating} onOpenChange={setCreating} />
      <ClanDialog
        key={editing?.id ?? "none"}
        mode="edit"
        clan={editing ?? undefined}
        open={editing !== null}
        onOpenChange={(open) => (open ? null : setEditing(null))}
      />
    </>
  );
}

function ClanTableRow({ clan, onEdit }: { clan: ClanRow; onEdit: () => void }) {
  const router = useRouter();
  const [pending, act] = useAction();
  return (
    <TableRow className={clan.archived ? "text-muted-foreground" : undefined}>
      <TableCell className="max-w-0 pl-5">
        <div className="flex items-center gap-2">
          <span className="truncate font-medium text-ink">{clan.name}</span>
          {clan.archived ? (
            <span className="inline-flex h-5 shrink-0 items-center rounded-full bg-muted px-2 text-xs font-medium text-muted-foreground">
              Archived
            </span>
          ) : null}
        </div>
        {clan.track ? <p className="truncate text-xs text-muted-foreground sm:hidden">{clan.track}</p> : null}
      </TableCell>
      <TableCell className="hidden sm:table-cell">{clan.track ?? "–"}</TableCell>
      <TableCell className="text-right tabular">{clan.mentors}</TableCell>
      <TableCell className="text-right tabular">{clan.mentees}</TableCell>
      <TableCell className="pr-5 text-right">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" disabled={pending} aria-label={`Actions for ${clan.name}`}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {clan.archived ? null : <DropdownMenuItem onSelect={onEdit}>Edit details</DropdownMenuItem>}
            <DropdownMenuItem
              onSelect={() =>
                act(() => setClanArchived({ clanId: clan.id, archived: !clan.archived }), {
                  onSuccess: () => router.refresh(),
                })
              }
            >
              {clan.archived ? "Restore" : "Archive"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
}

function ClanDialog({
  mode,
  clan,
  open,
  onOpenChange,
}: {
  mode: "create" | "edit";
  clan?: ClanRow;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [pending, act] = useAction();
  const [name, setName] = useState(clan?.name ?? "");
  const [track, setTrack] = useState(clan?.track ?? "");
  const [description, setDescription] = useState(clan?.description ?? "");
  const idp = `clan-${mode}`;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const done = () => {
      onOpenChange(false);
      if (mode === "create") {
        setName("");
        setTrack("");
        setDescription("");
      }
      router.refresh();
    };
    if (mode === "edit" && clan) {
      act(() => updateClan({ clanId: clan.id, name, track, description }), { onSuccess: done });
    } else {
      act(() => createClan({ name, track, description }), { onSuccess: done });
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "New clan" : "Edit clan details"}</DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "Creating a clan also switches the sidebar to it, so you can add people right away."
              : "Mentees see the name, track and description on their My clan page."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor={`${idp}-name`}>Name</Label>
            <Input id={`${idp}-name`} value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`${idp}-track`}>Track</Label>
            <Input
              id={`${idp}-track`}
              value={track}
              onChange={(e) => setTrack(e.target.value)}
              placeholder="Full Stack AI Engineering"
              maxLength={80}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`${idp}-description`}>Description</Label>
            <Textarea
              id={`${idp}-description`}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              maxLength={600}
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={pending || name.trim().length < 2}>
              {pending ? "Saving" : mode === "create" ? "Create clan" : "Save details"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
