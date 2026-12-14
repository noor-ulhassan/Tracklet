"use server";

import { and, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { announcement, membership, menteeNote, notification, user } from "@/db/schema";
import { run, UserError, zId } from "@/server/action-utils";
import { notify } from "@/server/notify";
import { assertAdmin, assertClanRole, assertSignedIn } from "@/server/session";

/* ------------------------------------------------------ announcements -- */

const postInput = z.object({
  /** null posts to every clan; only admins can do that. */
  clanId: zId.nullable(),
  title: z.string().trim().min(2, "Add a title.").max(140),
  body: z.string().trim().min(2, "Write the announcement.").max(6000),
  pinned: z.boolean().default(false),
});

export async function postAnnouncement(input: z.input<typeof postInput>) {
  return run(async () => {
    const data = postInput.parse(input);
    const author = data.clanId ? (await assertClanRole(data.clanId, ["mentor"])).user : await assertAdmin();
    await db.insert(announcement).values({ ...data, authorId: author.id });

    const audience = data.clanId
      ? await db.select({ id: membership.userId }).from(membership).where(eq(membership.clanId, data.clanId))
      : await db.select({ id: user.id }).from(user);
    await notify(
      audience.map((m) => m.id).filter((id) => id !== author.id),
      { title: data.title, body: data.body.slice(0, 140), href: "/announcements" },
    );
    return null;
  }, "Posted");
}

async function loadPost(id: string) {
  const [post] = await db.select().from(announcement).where(eq(announcement.id, zId.parse(id)));
  if (!post) throw new UserError("That post was deleted.");
  if (post.clanId) await assertClanRole(post.clanId, ["mentor"]);
  else await assertAdmin();
  return post;
}

export async function setAnnouncementPinned(input: { id: string; pinned: boolean }) {
  return run(
    async () => {
      const post = await loadPost(input.id);
      await db.update(announcement).set({ pinned: input.pinned }).where(eq(announcement.id, post.id));
      return null;
    },
    input.pinned ? "Pinned" : "Unpinned",
  );
}

export async function deleteAnnouncement(id: string) {
  return run(async () => {
    const post = await loadPost(id);
    await db.delete(announcement).where(eq(announcement.id, post.id));
    return null;
  }, "Post deleted");
}

/* -------------------------------------------------------- mentee notes -- */

const noteInput = z.object({
  clanId: zId,
  menteeId: zId,
  body: z.string().trim().min(2, "Write the note first.").max(4000),
});

export async function addMenteeNote(input: z.input<typeof noteInput>) {
  return run(async () => {
    const data = noteInput.parse(input);
    const { user: author } = await assertClanRole(data.clanId, ["mentor"]);
    const [member] = await db
      .select({ id: membership.id })
      .from(membership)
      .where(and(eq(membership.clanId, data.clanId), eq(membership.userId, data.menteeId)));
    if (!member) throw new UserError("They're not in this clan.");
    await db.insert(menteeNote).values({ ...data, authorId: author.id });
    return null;
  }, "Note saved");
}

export async function deleteMenteeNote(id: string) {
  return run(async () => {
    const [note] = await db.select().from(menteeNote).where(eq(menteeNote.id, zId.parse(id)));
    if (!note) return null;
    const { user: actor } = await assertClanRole(note.clanId, ["mentor"]);
    if (note.authorId !== actor.id && actor.role !== "admin") {
      throw new UserError("Only the mentor who wrote a note can delete it.");
    }
    await db.delete(menteeNote).where(eq(menteeNote.id, note.id));
    return null;
  }, "Note deleted");
}

/* ------------------------------------------------------- notifications -- */

export async function markNotificationsRead(ids?: string[]) {
  return run(async () => {
    const current = await assertSignedIn();
    await db
      .update(notification)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notification.userId, current.id),
          isNull(notification.readAt),
          ids?.length ? inArray(notification.id, ids) : undefined,
        ),
      );
    return null;
  });
}
