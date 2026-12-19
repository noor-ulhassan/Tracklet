import { AppShell, type NavItem } from "@/components/app/shell";
import { APP_NAME, ORG_NAME } from "@/lib/brand";
import { getMenteeWork, summarize } from "@/server/queries/mentee";
import { getReviewQueue } from "@/server/queries/mentor";
import { getNotifications } from "@/server/queries/shared";
import { standingOf } from "@/server/queries/stats";
import { getViewer } from "@/server/session";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const viewer = await getViewer();
  const { clan, user } = viewer;
  const isMentor = clan?.role === "mentor";

  const [notifications, reviewCount, standing] = await Promise.all([
    getNotifications(user.id),
    clan && isMentor ? getReviewQueue(clan.id).then((q) => q.length) : Promise.resolve(0),
    clan && !isMentor
      ? getMenteeWork(clan.id, user.id).then((w) => standingOf(summarize(w).overdue))
      : Promise.resolve(null),
  ]);

  const nav: NavItem[] = !clan
    ? []
    : isMentor
      ? [
          { key: "home", href: "/home", label: "Overview" },
          { key: "reviews", href: "/reviews", label: "Reviews", count: reviewCount },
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

  const clanLine = clan
    ? isMentor
      ? clan.viaAdmin
        ? "Admin access"
        : reviewCount
          ? `Mentor · ${reviewCount} to review`
          : "Mentor"
      : `Mentee · ${standing?.label.replace(/^Behind on (\d+).*/, "$1 overdue") ?? "On track"}`
    : null;

  return (
    <AppShell
      appName={APP_NAME}
      orgName={ORG_NAME}
      user={{ name: user.name, email: user.email, image: user.image }}
      clans={viewer.clans.map((c) => ({ id: c.id, name: c.name, track: c.track, role: c.role, viaAdmin: c.viaAdmin }))}
      activeClanId={clan?.id ?? null}
      clanLine={clanLine}
      nav={nav}
      footerNav={footerNav}
      isAdmin={viewer.isAdmin}
      notifications={notifications.map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        href: n.href,
        readAt: n.readAt?.toISOString() ?? null,
        createdAt: n.createdAt.toISOString(),
      }))}
    >
      {children}
    </AppShell>
  );
}
