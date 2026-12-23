import { AppShell, type NavItem, type ShellStatus } from "@/components/app/shell";
import { APP_NAME, ORG_NAME } from "@/lib/brand";
import { getMenteeWork, summarize } from "@/server/queries/mentee";
import { countWaiting } from "@/server/queries/mentor";
import { getNotifications } from "@/server/queries/shared";
import { standingOf } from "@/server/queries/stats";
import { getViewer, type Viewer } from "@/server/session";

/** The line under the clan name and the number beside Reviews. */
async function loadStatus(clan: Viewer["clan"], userId: string): Promise<ShellStatus> {
  if (!clan) return { reviews: 0, line: null };
  try {
    if (clan.role === "mentee") {
      const work = await getMenteeWork(clan.id, userId);
      return { reviews: 0, line: standingOf(summarize(work).overdue).label };
    }
    const reviews = await countWaiting(clan.id);
    return { reviews, line: clan.viaAdmin ? "Admin access" : reviews ? `Mentor, ${reviews} to review` : "Mentor" };
  } catch (error) {
    console.error("[shell] status", error);
    return { reviews: 0, line: null };
  }
}

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const viewer = await getViewer();
  const { clan, user } = viewer;
  const isMentor = clan?.role === "mentor";

  // Not awaited: the page starts loading at once, and these fill in when they arrive.
  const notifications = getNotifications(user.id).then((rows) =>
    rows.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      href: n.href,
      readAt: n.readAt?.toISOString() ?? null,
      createdAt: n.createdAt.toISOString(),
    })),
  ).catch((error) => {
    console.error("[shell] notifications", error);
    return [];
  });
  const status = loadStatus(clan, user.id);

  const nav: NavItem[] = !clan
    ? []
    : isMentor
      ? [
          { key: "home", href: "/home", label: "Overview" },
          { key: "reviews", href: "/reviews", label: "Reviews" },
          { key: "tasks", href: "/tasks", label: "Tasks" },
          { key: "roadmaps", href: "/roadmaps", label: "Roadmaps" },
          { key: "people", href: "/people", label: "Mentees" },
          { key: "attendance", href: "/attendance", label: "Attendance" },
          { key: "announcements", href: "/announcements", label: "Announcements" },
        ]
      : [
          { key: "home", href: "/home", label: "This week" },
          { key: "tasks", href: "/tasks", label: "My tasks" },
          { key: "roadmaps", href: "/roadmaps", label: "Roadmaps" },
          { key: "progress", href: "/progress", label: "My progress" },
          { key: "attendance", href: "/attendance", label: "Sessions" },
          { key: "people", href: "/people", label: "My clan" },
          { key: "announcements", href: "/announcements", label: "Announcements" },
        ];

  const footerNav: NavItem[] = [
    ...(viewer.isAdmin ? [{ key: "admin" as const, href: "/admin", label: "Workspace" }] : []),
    { key: "settings", href: "/settings", label: "Settings" },
  ];

  return (
    <AppShell
      appName={APP_NAME}
      orgName={ORG_NAME}
      user={{ name: user.name, email: user.email, image: user.image }}
      clans={viewer.clans.map((c) => ({ id: c.id, name: c.name, track: c.track, role: c.role, viaAdmin: c.viaAdmin }))}
      activeClanId={clan?.id ?? null}
      status={status}
      nav={nav}
      footerNav={footerNav}
      isAdmin={viewer.isAdmin}
      notifications={notifications}
    >
      {children}
    </AppShell>
  );
}
