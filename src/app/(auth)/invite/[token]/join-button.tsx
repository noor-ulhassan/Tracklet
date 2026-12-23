"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { useAction } from "@/lib/use-action";
import { acceptInvite } from "@/server/actions/members";
import { navigate } from "@/components/app/nav-progress";

export function JoinButton({ token, clanName }: { token: string; clanName: string }) {
  const router = useRouter();
  const [pending, act] = useAction();
  return (
    <Button
      size="lg"
      className="w-full"
      disabled={pending}
      onClick={() => act(() => acceptInvite(token), { onSuccess: () => navigate(router, "/home") })}
    >
      {pending ? <Loader2 className="animate-spin" /> : null}
      Join {clanName}
    </Button>
  );
}

/** For someone signed in with a different account than the invite is for. */
export function SignOutButton() {
  const [pending, setPending] = useState(false);
  return (
    <Button
      size="lg"
      className="mt-5 w-full"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        await authClient.signOut();
        window.location.reload();
      }}
    >
      {pending ? <Loader2 className="animate-spin" /> : null}
      Sign out
    </Button>
  );
}
