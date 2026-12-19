"use server";

import { and, eq, max } from "drizzle-orm";
import { updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { roadmap, roadmapItem, TASK_KINDS } from "@/db/schema";
import { newId } from "@/lib/id";
import { run, UserError, zId, zOptionalText } from "@/server/action-utils";
import { ROADMAPS_TAG } from "@/server/queries/roadmaps";
import { assertSignedIn, ForbiddenError, getClanAccess } from "@/server/session";

/** Roadmaps are shared by every clan, so any mentor or admin can shape them. */
async function assertCanEditRoadmaps() {
  const user = await assertSignedIn();
  if (user.role === "admin") return user;
  const clans = await getClanAccess(user.id, false);
  if (!clans.some((c) => c.role === "mentor")) throw new ForbiddenError("Only mentors can change roadmaps.");
  return user;
}

const linkInput = z.object({
  label: z.string().trim().min(1, "Give every link a name.").max(120),
  url: z
    .string()
    .trim()
    .url("One of the links isn't a full web address. Start it with https://")
    .refine((v) => /^https?:\/\//i.test(v), "Links need to start with http:// or https://"),
});

const stepInput = z.object({
  roadmapId: zId,
  itemId: zId.optional(),
  section: z.string().trim().min(1, "Pick or type a section.").max(80),
  title: z.string().trim().min(2, "Give the step a title.").max(140),
  kind: z.enum(TASK_KINDS),
  pace: zOptionalText(80),
  brief: zOptionalText(4000),
  deliverable: zOptionalText(600),
  links: z.array(linkInput).max(20, "Keep it to 20 links or fewer.").default([]),
});
export type RoadmapStepInput = z.input<typeof stepInput>;

function slug(text: string) {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "step"
  );
}

/** Adds a step to a roadmap, or saves changes to one. Tasks already assigned keep their own copy. */
export async function saveRoadmapStep(input: RoadmapStepInput) {
  return run(
    async () => {
      await assertCanEditRoadmaps();
      const data = stepInput.parse(input);
      const [exists] = await db.select({ id: roadmap.id }).from(roadmap).where(eq(roadmap.id, data.roadmapId));
      if (!exists) throw new UserError("That roadmap no longer exists. Reload the page.");

      const values = {
        section: data.section,
        title: data.title,
        kind: data.kind,
        pace: data.pace,
        brief: data.brief,
        deliverable: data.deliverable,
        links: data.links,
      };

      if (data.itemId) {
        const updated = await db
          .update(roadmapItem)
          .set(values)
          .where(and(eq(roadmapItem.roadmapId, data.roadmapId), eq(roadmapItem.id, data.itemId)))
          .returning({ id: roadmapItem.id });
        if (updated.length === 0) throw new UserError("That step was deleted. Reload the page.");
        updateTag(ROADMAPS_TAG);
        return { id: data.itemId };
      }

      const [{ last }] = await db
        .select({ last: max(roadmapItem.position) })
        .from(roadmapItem)
        .where(eq(roadmapItem.roadmapId, data.roadmapId));
      const id = `${slug(data.title)}-${newId(5).toLowerCase()}`;
      await db.insert(roadmapItem).values({ roadmapId: data.roadmapId, id, position: (last ?? -1) + 1, ...values });
      updateTag(ROADMAPS_TAG);
      return { id };
    },
    input.itemId ? "Step saved" : "Step added",
  );
}

/** Removes a step from a roadmap. Tasks made from it stay with the mentees who have them. */
export async function deleteRoadmapStep(roadmapId: string, itemId: string) {
  return run(async () => {
    await assertCanEditRoadmaps();
    const ids = z.object({ roadmapId: zId, itemId: zId }).parse({ roadmapId, itemId });
    const removed = await db
      .delete(roadmapItem)
      .where(and(eq(roadmapItem.roadmapId, ids.roadmapId), eq(roadmapItem.id, ids.itemId)))
      .returning({ id: roadmapItem.id });
    if (removed.length === 0) throw new UserError("That step was already deleted.");
    updateTag(ROADMAPS_TAG);
    return null;
  }, "Step deleted");
}
