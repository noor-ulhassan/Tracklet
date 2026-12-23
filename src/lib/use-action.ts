"use client";

import { unstable_rethrow } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/server/action-utils";

/**
 * Calls a server action, shows its message or error as a toast, and exposes
 * a pending flag for the button that triggered it.
 *
 *   const [pending, act] = useAction();
 *   act(() => startAssignment(id), { onSuccess: () => setOpen(false) });
 */
export function useAction() {
  const [pending, startTransition] = useTransition();

  function act<T>(
    call: () => Promise<ActionResult<T>>,
    opts: { onSuccess?: (data: T) => void; silent?: boolean; success?: string } = {},
  ) {
    startTransition(async () => {
      let result: ActionResult<T>;
      try {
        result = await call();
      } catch (error) {
        unstable_rethrow(error);
        // The request never got an answer. Keep the page, and what was typed, as it is.
        toast.error("Couldn't reach Tracklet. Check your connection and try again.");
        return;
      }
      if (result.ok) {
        if (!opts.silent && (opts.success ?? result.message)) toast.success(opts.success ?? result.message);
        opts.onSuccess?.(result.data);
      } else {
        toast.error(result.error);
      }
    });
  }

  return [pending, act] as const;
}
