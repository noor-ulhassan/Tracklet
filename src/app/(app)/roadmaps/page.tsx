import type { Metadata } from "next";
import { RoadmapBrowser } from "@/features/tasks/roadmap-browser";
import { requireClan } from "@/server/session";

export const metadata: Metadata = { title: "Roadmaps" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [viewer, { r }] = await Promise.all([requireClan(), searchParams]);
  return <RoadmapBrowser viewer={viewer} roadmapId={Array.isArray(r) ? r[0] : r} />;
}
