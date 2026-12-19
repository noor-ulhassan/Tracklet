import { NextResponse } from "next/server";
import { and, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { assignment, task } from "@/db/schema";
import { getClanMembers } from "@/server/queries/mentor";
import { getRoadmaps } from "@/server/queries/roadmaps";
import { getViewer } from "@/server/session";

/** What the assign drawer needs: the clan's mentees and which roadmap tasks are already out. */
export async function GET() {
  const { clan } = await getViewer();
  if (!clan || clan.role !== "mentor") return NextResponse.json({ error: "Only mentors can assign tasks." }, { status: 403 });

  const [members, clanWide, rows, roadmaps] = await Promise.all([
    getClanMembers(clan.id),
    db
      .select({ ref: task.roadmapItem })
      .from(task)
      .where(and(eq(task.clanId, clan.id), eq(task.audience, "clan"), isNotNull(task.roadmapItem))),
    db
      .select({ ref: task.roadmapItem, menteeId: assignment.menteeId })
      .from(assignment)
      .innerJoin(task, eq(task.id, assignment.taskId))
      .where(and(eq(task.clanId, clan.id), isNotNull(task.roadmapItem))),
    getRoadmaps(),
  ]);

  const given: Record<string, string[]> = {};
  for (const r of rows) (given[r.ref as string] ??= []).push(r.menteeId);

  return NextResponse.json({
    clanId: clan.id,
    mentees: members.filter((m) => m.role === "mentee").map((m) => ({ id: m.id, name: m.name })),
    assigned: clanWide.map((r) => r.ref as string),
    given,
    roadmaps,
  });
}
