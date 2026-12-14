import { APP_NAME } from "@/lib/brand";

/**
 * Sends mail through Resend when RESEND_API_KEY is set. Without it, emails are
 * skipped and the app falls back to copyable links, so nothing breaks.
 */
export const emailEnabled = Boolean(process.env.RESEND_API_KEY);

export async function sendEmail(input: { to: string; subject: string; text: string }) {
  if (!emailEnabled) return { sent: false as const };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM ?? `${APP_NAME} <onboarding@resend.dev>`,
      to: input.to,
      subject: input.subject,
      text: input.text,
    }),
  });
  if (!res.ok) {
    console.error("[email] Resend rejected the message", res.status, await res.text());
    return { sent: false as const };
  }
  return { sent: true as const };
}
