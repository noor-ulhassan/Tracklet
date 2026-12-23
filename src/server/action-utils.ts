import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ForbiddenError } from "@/server/session";

export type ActionResult<T = null> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string };

/** A problem the person can fix; its message is shown to them as-is. */
export class UserError extends Error {}

/**
 * Runs a mutation, refreshes the UI, and turns expected failures into a
 * message for a toast. Unexpected errors are logged and reported generically.
 *
 * Pass `stay: false` when the page the person is on goes away with the change, like deleting
 * a task from its own page. The caller then moves on and refreshes, instead of flashing "not found".
 */
export async function run<T>(fn: () => Promise<T>, message?: string, { stay = true } = {}): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    if (stay) revalidatePath("/", "layout");
    return { ok: true, data, message };
  } catch (error) {
    if (error instanceof UserError || error instanceof ForbiddenError) {
      return { ok: false, error: error.message };
    }
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      return { ok: false, error: issue?.message ?? "Some fields need another look." };
    }
    console.error("[action]", error);
    return { ok: false, error: "That didn't save. Try again in a moment." };
  }
}

export const zId = z.string().min(1).max(64);
export const zDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date.");
export const zOptionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));
export const zOptionalUrl = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^https?:\/\/\S+$/i.test(v), "Links need to start with http:// or https://");
