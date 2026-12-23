import "server-only";
import { db } from "@/db";
import { notification } from "@/db/schema";

type Message = { title: string; body?: string | null; href?: string | null };

/** The same message for several people. */
export async function notify(userIds: string[], message: Message) {
  await notifyEach([...new Set(userIds)].map((userId) => ({ userId, ...message })));
}

/** A different message per person, saved in one go. */
export async function notifyEach(messages: (Message & { userId: string })[]) {
  const rows = messages.filter((m) => m.userId);
  if (rows.length === 0) return;
  await db.insert(notification).values(
    rows.map((m) => ({ userId: m.userId, title: m.title, body: m.body ?? null, href: m.href ?? null })),
  );
}
