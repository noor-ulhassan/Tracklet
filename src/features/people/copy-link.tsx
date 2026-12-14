"use client";

import { useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAction } from "@/lib/use-action";
import { createResetLink } from "@/server/actions/account";

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Link copied");
    return true;
  } catch {
    toast.error("Couldn't copy. Select the link and copy it by hand.");
    return false;
  }
}

export function CopyLinkButton({
  link,
  label = "Copy link",
  variant = "outline",
  size = "sm",
}: {
  /** A function lets callers build the link on click (for example from location.origin). */
  link: string | (() => string);
  label?: string;
  variant?: "outline" | "ghost" | "secondary";
  size?: "sm" | "default";
}) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      onClick={async () => {
        const ok = await copyText(typeof link === "function" ? link() : link);
        if (ok) {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        }
      }}
    >
      {copied ? <Check /> : <Copy />}
      {copied ? "Copied" : label}
    </Button>
  );
}

/**
 * Creates a one-hour password reset link and shows it in a dialog.
 * Render `dialog` once next to wherever `create` is called from.
 */
export function useResetLink() {
  const [pending, act] = useAction();
  const [state, setState] = useState<{ link: string; name: string } | null>(null);

  function create(input: { userId: string; clanId?: string }, name: string) {
    act(() => createResetLink(input), {
      silent: true,
      onSuccess: (data) => setState({ link: data.link, name }),
    });
  }

  const dialog: ReactNode = (
    <Dialog open={state !== null} onOpenChange={(open) => (open ? null : setState(null))}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reset link for {state?.name}</DialogTitle>
          <DialogDescription>Works once, for one hour. Send it to them directly.</DialogDescription>
        </DialogHeader>
        <Input
          readOnly
          value={state?.link ?? ""}
          aria-label="Reset link"
          onFocus={(e) => e.currentTarget.select()}
        />
        <DialogFooter>
          {state ? <CopyLinkButton link={state.link} size="default" /> : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  return { pending, create, dialog };
}

export function ResetLinkButton({
  userId,
  clanId,
  name,
}: {
  userId: string;
  clanId?: string;
  name: string;
}) {
  const { pending, create, dialog } = useResetLink();
  return (
    <>
      <Button variant="outline" disabled={pending} onClick={() => create({ userId, clanId }, name)}>
        {pending ? "Making link" : "Make reset link"}
      </Button>
      {dialog}
    </>
  );
}
