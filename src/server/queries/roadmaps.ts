import "server-only";
import { cache } from "react";
import { and, asc, eq, inArray, isNull, notInArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { appSetting, roadmap, roadmapItem, task } from "@/db/schema";
import { DEFAULT_ROADMAPS, MOVED_STEPS, RETIRED_ROADMAPS, ROADMAPS_VERSION, type Roadmap } from "@/data/roadmaps";

const VERSION_KEY = "roadmaps_version";

/**
 * Brings the database in line with the fellowship document (DEFAULT_ROADMAPS):
 * fills an empty workspace, rewrites the document's steps to match, moves steps that
 * changed roadmap (and the tasks that point at them), and keeps steps mentors added.
 * Runs once per ROADMAPS_VERSION. Safe to run twice.
 */
async function syncDefaults() {
  await db
    .insert(roadmap)
    .values(DEFAULT_ROADMAPS.map((r, i) => ({ id: r.id, title: r.title, summary: r.summary, position: i })))
    .onConflictDoUpdate({
      target: roadmap.id,
      set: { title: sql`excluded.title`, summary: sql`excluded.summary`, position: sql`excluded.position`, updatedAt: new Date() },
    });

  // Steps mentors added to a retired roadmap go to the roadmap its steps moved to.
  const movedIds = Object.keys(MOVED_STEPS).map((ref) => ref.split("/")[1]);
  for (const retired of RETIRED_ROADMAPS) {
    const target = Object.entries(MOVED_STEPS).find(([from]) => from.startsWith(`${retired}/`))?.[1].split("/")[0];
    if (target) {
      await db
        .update(roadmapItem)
        .set({ roadmapId: target, position: sql`${roadmapItem.position} + 1000` })
        .where(and(eq(roadmapItem.roadmapId, retired), notInArray(roadmapItem.id, movedIds)));
    }
  }
  for (const [from, to] of Object.entries(MOVED_STEPS)) {
    await db.update(task).set({ roadmapItem: to }).where(eq(task.roadmapItem, from));
  }
  if (RETIRED_ROADMAPS.length) await db.delete(roadmap).where(inArray(roadmap.id, RETIRED_ROADMAPS));

  // Mentor-added steps keep their order, after the document's steps.
  for (const r of DEFAULT_ROADMAPS) {
    await db
      .update(roadmapItem)
      .set({ position: sql`${roadmapItem.position} + ${r.items.length}` })
      .where(and(eq(roadmapItem.roadmapId, r.id), notInArray(roadmapItem.id, r.items.map((i) => i.id))));
  }

  const rows = DEFAULT_ROADMAPS.flatMap((r) =>
    r.items.map((item, i) => ({
      roadmapId: r.id,
      id: item.id,
      section: item.section,
      title: item.title,
      kind: item.kind,
      pace: item.pace ?? null,
      minDays: item.minDays ?? null,
      maxDays: item.maxDays ?? null,
      videoHours: item.videoHours ?? null,
      brief: item.brief ?? null,
      deliverable: item.deliverable ?? null,
      links: item.links,
      position: i,
    })),
  );
  await db
    .insert(roadmapItem)
    .values(rows)
    .onConflictDoUpdate({
      target: [roadmapItem.roadmapId, roadmapItem.id],
      set: {
        section: sql`excluded.section`,
        title: sql`excluded.title`,
        kind: sql`excluded.kind`,
        pace: sql`excluded.pace`,
        minDays: sql`excluded.min_days`,
        maxDays: sql`excluded.max_days`,
        videoHours: sql`excluded.video_hours`,
        brief: sql`excluded.brief`,
        deliverable: sql`excluded.deliverable`,
        links: sql`excluded.links`,
        position: sql`excluded.position`,
        updatedAt: new Date(),
      },
    });

  // Tasks given out before estimates existed get the step's estimate. Nothing else on them changes.
  for (const row of rows) {
    if (row.minDays == null) continue;
    await db
      .update(task)
      .set({ estimateMinDays: row.minDays, estimateMaxDays: row.maxDays, videoHours: row.videoHours })
      .where(and(eq(task.roadmapItem, `${row.roadmapId}/${row.id}`), isNull(task.estimateMinDays)));
  }

  await db
    .insert(appSetting)
    .values({ key: VERSION_KEY, value: String(ROADMAPS_VERSION) })
    .onConflictDoUpdate({ target: appSetting.key, set: { value: String(ROADMAPS_VERSION), updatedAt: new Date() } });
}

async function load() {
  return Promise.all([
    db.select().from(roadmap).orderBy(asc(roadmap.position), asc(roadmap.title)),
    db.select().from(roadmapItem).orderBy(asc(roadmapItem.position), asc(roadmapItem.createdAt)),
  ]);
}

/** Changes whenever a step is added, edited or deleted, or the document's version moves on. */
async function readStamp() {
  const [row] = await db
    .select({
      steps: sql<number>`count(*)`.mapWith(Number),
      latest: sql<string | null>`max(${roadmapItem.updatedAt})::text`,
      version: sql<string | null>`(select ${appSetting.value} from ${appSetting} where ${appSetting.key} = ${VERSION_KEY})`,
    })
    .from(roadmapItem);
  return { version: Number(row?.version ?? 0), key: `${row?.version}:${row?.steps}:${row?.latest}` };
}

async function readRoadmaps(): Promise<Roadmap[]> {
  const [roadmaps, items] = await load();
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
        minDays: i.minDays ?? undefined,
        maxDays: i.maxDays ?? undefined,
        videoHours: i.videoHours ?? undefined,
        brief: i.brief ?? undefined,
        deliverable: i.deliverable ?? undefined,
        links: i.links,
      })),
  }));
}

let kept: { key: string; roadmaps: Promise<Roadmap[]> } | null = null;

/**
 * Every roadmap with its steps in order. They change rarely, so the server keeps them in memory
 * and only checks, with one small query, that nothing has changed since.
 */
export const getRoadmaps = cache(async (): Promise<Roadmap[]> => {
  let stamp = await readStamp();
  if (stamp.version < ROADMAPS_VERSION) {
    await syncDefaults();
    stamp = await readStamp();
  }
  if (kept?.key !== stamp.key) {
    const next = { key: stamp.key, roadmaps: readRoadmaps() };
    kept = next;
    next.roadmaps.catch(() => {
      if (kept === next) kept = null;
    });
  }
  return kept!.roadmaps;
});
