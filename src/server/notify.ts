import "server-only";
import { db } from "@/db";
import { notification } from "@/db/schema";

export async function notify(
  userIds: string[],
  message: { title: string; body?: string | null; href?: string | null },
) {
  const unique = [...new Set(userIds)].filter(Boolean);
  if (unique.length === 0) return;
  await db.insert(notification).values(
    unique.map((userId) => ({
      userId,
      title: message.title,
      body: message.body ?? null,
      href: message.href ?? null,
    })),
  );
}
