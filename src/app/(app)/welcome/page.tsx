import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ORG_NAME } from "@/lib/brand";
import { getViewer } from "@/server/session";
import { CreateFirstClan } from "./create-first-clan";

export const metadata: Metadata = { title: "Welcome" };

export default async function WelcomePage() {
  const viewer = await getViewer();
  if (viewer.clan) redirect("/home");

  if (viewer.isAdmin) {
    return (
      <div className="max-w-xl pt-6">
        <h1 className="text-[2.1rem] leading-tight font-semibold tracking-[-0.03em] text-ink">Set up your first clan</h1>
        <p className="mt-3 text-[0.95rem] text-muted-foreground">
          A clan is one group of mentors and mentees working through the same track. Create it, then add your co-mentors
          and mentees by email from the Mentees page.
        </p>
        <CreateFirstClan />
      </div>
    );
  }

  return (
    <div className="max-w-xl pt-6">
      <h1 className="text-[2.1rem] leading-tight font-semibold tracking-[-0.03em] text-ink">You&apos;re not in a clan yet</h1>
      <p className="mt-3 text-[0.95rem] text-muted-foreground">
        Your account is ready. Ask a {ORG_NAME} mentor to add <span className="font-medium text-ink">{viewer.user.email}</span>{" "}
        to their clan. Once they do, refresh this page and your tasks will be here.
      </p>
    </div>
  );
}
