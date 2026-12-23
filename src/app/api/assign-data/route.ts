import { NextResponse } from "next/server";
import { getClanMembers, getRoadmapUse } from "@/server/queries/mentor";
import { getRoadmaps } from "@/server/queries/roadmaps";
import { getViewer } from "@/server/session";

/** What the assign drawer needs: the clan's mentees and which roadmap tasks are already out. */
export async function GET() {
  const { clan } = await getViewer();
  if (!clan || clan.role !== "mentor") return NextResponse.json({ error: "Only mentors can assign tasks." }, { status: 403 });

  const [members, { given, assigned }, roadmaps] = await Promise.all([
    getClanMembers(clan.id),
    getRoadmapUse(clan.id),
    getRoadmaps(),
  ]);

  return NextResponse.json({
    clanId: clan.id,
    mentees: members.filter((m) => m.role === "mentee").map((m) => ({ id: m.id, name: m.name })),
    assigned,
    given,
    roadmaps,
  });
}
