"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useAction } from "@/lib/use-action";
import { revokeInvite } from "@/server/actions/members";
import { CopyLinkButton } from "./copy-link";

export type PendingInvite = {
  id: string;
  email: string;
  role: "mentor" | "mentee";
  token: string;
  /** Pre-formatted on the server, for example "2 days ago". */
  sent: string;
};

export function PendingInviteList({ invites }: { invites: PendingInvite[] }) {
  return (
    <ul className="divide-y">
      {invites.map((i) => (
        <InviteRow key={i.id} invite={i} />
      ))}
    </ul>
  );
}

function InviteRow({ invite }: { invite: PendingInvite }) {
  const router = useRouter();
  const [pending, act] = useAction();
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-ink">{invite.email}</p>
        <p className="text-xs text-muted-foreground">
          {invite.role === "mentor" ? "Mentor" : "Mentee"} · Invited {invite.sent}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <CopyLinkButton link={() => `${window.location.origin}/invite/${invite.token}`} />
        <Button
          variant="ghost"
          size="sm"
          disabled={pending}
          onClick={() => act(() => revokeInvite(invite.id), { onSuccess: () => router.refresh() })}
        >
          Remove
        </Button>
      </div>
    </li>
  );
}
