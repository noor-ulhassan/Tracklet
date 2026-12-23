import type { FormEvent } from "react";

/** Which review button sent the form. Pressing Enter in a field counts as marking it complete. */
export function decisionFrom(e: FormEvent): "approve" | "changes" {
  const button = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
  return button?.value === "changes" ? "changes" : "approve";
}
