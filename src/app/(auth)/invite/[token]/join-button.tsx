"use client";

import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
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
