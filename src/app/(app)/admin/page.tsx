import type { Metadata } from "next";
import { Workspace } from "@/features/admin/workspace";
import { requireAdminPage } from "@/server/session";

export const metadata: Metadata = { title: "Workspace" };

export default async function AdminPage() {
  const viewer = await requireAdminPage();
  return <Workspace viewer={viewer} />;
}
