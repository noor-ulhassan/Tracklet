import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { roadmap, roadmapItem } from "@/db/schema";
import { DEFAULT_ROADMAPS, type Roadmap } from "@/data/roadmaps";

/** Fills an empty workspace with the fellowship roadmaps. Safe to run twice. */
async function seedDefaults() {
  await db
    .insert(roadmap)
    .values(DEFAULT_ROADMAPS.map((r, i) => ({ id: r.id, title: r.title, summary: r.summary, position: i })))
    .onConflictDoNothing();
  await db
    .insert(roadmapItem)
    .values(
      DEFAULT_ROADMAPS.flatMap((r) =>
        r.items.map((item, i) => ({
          roadmapId: r.id,
          id: item.id,
          section: item.section,
          title: item.title,
          kind: item.kind,
          pace: item.pace ?? null,
          brief: item.brief ?? null,
          deliverable: item.deliverable ?? null,
          links: item.links,
          position: i,
        })),
      ),
    )
    .onConflictDoNothing();
}

async function load() {
  return Promise.all([
    db.select().from(roadmap).orderBy(asc(roadmap.position), asc(roadmap.title)),
    db.select().from(roadmapItem).orderBy(asc(roadmapItem.position), asc(roadmapItem.createdAt)),
  ]);
}

export const ROADMAPS_TAG = "roadmaps";

async function readRoadmaps(): Promise<Roadmap[]> {
  let [roadmaps, items] = await load();
  if (roadmaps.length === 0) {
    await seedDefaults();
    [roadmaps, items] = await load();
  }
  return roadmaps.map((r) => ({
    id: r.id,
    title: r.title,
    summary: r.summary,
    items: items
      .filter((i) => i.roadmapId === r.id)
      .map((i) => ({
        id: i.id,
        section: i.section,
        title: i.title,
        kind: i.kind,
        pace: i.pace ?? undefined,
        brief: i.brief ?? undefined,
        deliverable: i.deliverable ?? undefined,
        links: i.links,
      })),
  }));
}

/**
 * Every roadmap with its steps in order. Roadmaps change rarely, so they are kept in the
 * server cache and cleared whenever a step is added, edited or deleted.
 */
export const getRoadmaps = cache(
  unstable_cache(readRoadmaps, ["roadmaps-v1"], { tags: [ROADMAPS_TAG], revalidate: 3600 }),
);
