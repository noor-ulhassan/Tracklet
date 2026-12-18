import { NextResponse } from "next/server";
import { getMenteeWork } from "@/server/queries/mentee";
import { getClanMembers, getTaskBoard } from "@/server/queries/mentor";
import { getViewer } from "@/server/session";

/** Things you can jump to from the search box: mentees and tasks for mentors, your own tasks for mentees. */
export async function GET() {
  const { clan, user } = await getViewer();
  if (!clan) return NextResponse.json({ items: [] });

  if (clan.role === "mentor") {
    const [members, tasks] = await Promise.all([getClanMembers(clan.id), getTaskBoard(clan.id)]);
    return NextResponse.json({
      items: [
        ...members.filter((m) => m.role === "mentee").map((m) => ({ label: m.name, hint: m.email, href: `/people/${m.id}`, group: "Mentees" })),
        ...tasks.map((t) => ({ label: t.title, hint: "Task", href: `/tasks/${t.id}`, group: "Tasks" })),
      ],
    });
  }
  const work = await getMenteeWork(clan.id, user.id);
  return NextResponse.json({
    items: work.map((w) => ({ label: w.title, hint: "Task", href: `/assignments/${w.id}`, group: "Tasks" })),
  });
}
