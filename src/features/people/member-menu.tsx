"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal } from "lucide-react";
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
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAction } from "@/lib/use-action";
import { changeMemberRole, removeMember } from "@/server/actions/members";

/** The "..." menu on a person's row: change their role or remove them. */
export function MemberMenu({
  membershipId,
  name,
  role,
  canChangeRole = true,
  canRemove = true,
}: {
  membershipId: string;
  name: string;
  role: "mentor" | "mentee";
  canChangeRole?: boolean;
  canRemove?: boolean;
}) {
  const router = useRouter();
  const [pending, act] = useAction();
  const [confirming, setConfirming] = useState(false);
  const nextRole = role === "mentee" ? "mentor" : "mentee";

  if (!canChangeRole && !canRemove) return null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" disabled={pending} aria-label={`Actions for ${name}`}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {canChangeRole ? (
            <DropdownMenuItem
              onSelect={() =>
                act(() => changeMemberRole({ membershipId, role: nextRole }), { onSuccess: () => router.refresh() })
              }
            >
              {role === "mentee" ? "Make mentor" : "Make mentee"}
            </DropdownMenuItem>
          ) : null}
          {canRemove ? (
            <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>
              Remove from clan
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {name} from this clan?</AlertDialogTitle>
            <AlertDialogDescription>This also deletes their tasks and progress in this clan.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep in clan</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => act(() => removeMember(membershipId), { onSuccess: () => router.refresh() })}
            >
              Remove from clan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
