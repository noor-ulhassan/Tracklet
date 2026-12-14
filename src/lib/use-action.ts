"use client";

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
      const result = await call();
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
