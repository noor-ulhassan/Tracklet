"use client";

import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useAction } from "@/lib/use-action";
import { deleteMeeting } from "@/server/actions/meetings";
import { MeetingDialog, type MeetingDraft } from "./meeting-form";
import { leaveDeleted } from "@/components/app/nav-progress";

export function MeetingActions({ clanId, meeting, zone }: { clanId: string; meeting: MeetingDraft; zone: string }) {
  const router = useRouter();
  const [pending, act] = useAction();
  return (
    <>
      <MeetingDialog
        clanId={clanId}
        meeting={meeting}
        zone={zone}
        trigger={
          <Button variant="outline">
            <Pencil /> Edit
          </Button>
        }
      />
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="outline">
            <Trash2 /> Delete
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this session?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{meeting.title}&rdquo; and its attendance marks will be removed. This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep session</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={pending}
              onClick={() => act(() => deleteMeeting(meeting.id), { onSuccess: () => leaveDeleted(router, "/attendance") })}
            >
              Delete session
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
