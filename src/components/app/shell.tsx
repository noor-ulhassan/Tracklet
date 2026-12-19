"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Bell,
  CalendarCheck,
  Check,
  ChevronsUpDown,
  ClipboardCheck,
  Home,
  ListTodo,
  Route,
  LogOut,
  Megaphone,
  Menu,
  Settings,
  Shield,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/app/bits";
import { Jump } from "@/components/app/jump";
import { NavProgress } from "@/components/app/nav-progress";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { authClient } from "@/lib/auth-client";
import { timeAgo } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { switchClan } from "@/server/actions/clans";
import { markNotificationsRead } from "@/server/actions/community";
import { navigate } from "@/components/app/nav-progress";

export type NavKey =
  | "home"
  | "tasks"
  | "roadmaps"
  | "reviews"
  | "progress"
  | "people"
  | "attendance"
  | "announcements"
  | "admin"
  | "settings";

const ICONS: Record<NavKey, LucideIcon> = {
  home: Home,
  tasks: ListTodo,
  roadmaps: Route,
  reviews: ClipboardCheck,
  progress: TrendingUp,
  people: Users,
  attendance: CalendarCheck,
  announcements: Megaphone,
  admin: Shield,
  settings: Settings,
};

export type NavItem = { key: NavKey; href: string; label: string; count?: number };

export type ShellProps = {
  appName: string;
  orgName: string;
  user: { name: string; email: string; image: string | null };
  clans: { id: string; name: string; track: string | null; role: "mentor" | "mentee"; viaAdmin: boolean }[];
  activeClanId: string | null;
  /** One line under the clan name: "Mentee · On track", "Mentor · 2 to review". */
  clanLine: string | null;
  nav: NavItem[];
  footerNav: NavItem[];
  notifications: { id: string; title: string; body: string | null; href: string | null; readAt: string | null; createdAt: string }[];
  isAdmin: boolean;
  children: ReactNode;
};

export function AppShell(props: ShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [jumpOpen, setJumpOpen] = useState(false);
  const pages = [...props.nav, ...props.footerNav].map((n) => ({ label: n.label, href: n.href }));
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[268px_minmax(0,1fr)]">
      <NavProgress />
      <Jump pages={pages} open={jumpOpen} onOpenChange={setJumpOpen} />
      <aside className="sticky top-0 hidden h-dvh border-r bg-sidebar lg:block">
        <SidebarBody {...props} onSearch={() => setJumpOpen(true)} />
      </aside>

      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-sidebar/95 px-4 backdrop-blur lg:hidden">
        <Button variant="ghost" size="icon" aria-label="Open menu" onClick={() => setMobileOpen(true)}>
          <Menu />
        </Button>
        <Brand appName={props.appName} orgName={props.orgName} compact />
        <Notifications items={props.notifications} />
      </div>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[284px] p-0 sm:max-w-[284px]">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SidebarBody
            {...props}
            onNavigate={() => setMobileOpen(false)}
            onSearch={() => {
              setMobileOpen(false);
              setJumpOpen(true);
            }}
          />
        </SheetContent>
      </Sheet>

      <main className="min-w-0 px-4 py-6 sm:px-8 lg:px-10 lg:py-9">
        <div className="mx-auto w-full max-w-[1120px]">{props.children}</div>
      </main>
    </div>
  );
}

function Brand({ appName, orgName, compact }: { appName: string; orgName: string; compact?: boolean }) {
  return (
    <Link href="/home" className="flex items-center gap-2.5 rounded-lg">
      <span className="grid size-9 place-items-center rounded-[11px] bg-pine text-primary-foreground">
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
          {/* Three steps climbing: a track you move along. */}
          <path d="M4 17h5v-5h5V7h6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {!compact ? (
        <span className="leading-tight">
          <span className="block font-heading text-[1.05rem] font-semibold tracking-[-0.01em] text-ink">{appName}</span>
          <span className="block text-xs text-muted-foreground">{orgName}</span>
        </span>
      ) : (
        <span className="font-heading text-[1.05rem] font-semibold text-ink">{appName}</span>
      )}
    </Link>
  );
}

function SidebarBody(props: ShellProps & { onNavigate?: () => void; onSearch: () => void }) {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/home"
      ? pathname === "/home"
      : pathname.startsWith(href) || (href === "/tasks" && pathname.startsWith("/assignments"));

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 px-5 pt-5 pb-4">
        <Brand appName={props.appName} orgName={props.orgName} />
        <div className="hidden lg:block">
          <Notifications items={props.notifications} />
        </div>
      </div>

      <div className="px-3">
        <ClanSwitcher {...props} />
      </div>

      <div className="mt-3 px-3">
        <button
          type="button"
          onClick={props.onSearch}
          className="flex h-9 w-full items-center gap-2.5 rounded-lg border bg-card px-3 text-sm text-muted-foreground transition-colors hover:text-ink"
        >
          <Search className="size-4" aria-hidden />
          <span className="flex-1 text-left">Search</span>
          <kbd className="hidden rounded border bg-muted px-1.5 text-[11px] lg:inline">Ctrl K</kbd>
        </button>
      </div>

      <nav className="mt-4 flex-1 space-y-0.5 overflow-y-auto px-3" aria-label="Main">
        {props.nav.map((item) => (
          <NavLink key={item.key} item={item} active={isActive(item.href)} onNavigate={props.onNavigate} />
        ))}
      </nav>

      <div className="space-y-0.5 border-t px-3 pt-3 pb-3">
        {props.footerNav.map((item) => (
          <NavLink key={item.key} item={item} active={isActive(item.href)} onNavigate={props.onNavigate} />
        ))}
        <UserMenu user={props.user} />
      </div>
    </div>
  );
}

function NavLink({ item, active, onNavigate }: { item: NavItem; active: boolean; onNavigate?: () => void }) {
  const Icon = ICONS[item.key];
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex h-10 items-center gap-3 rounded-xl px-3 text-[0.94rem] text-muted-foreground transition-colors hover:bg-muted hover:text-ink",
        active && "bg-pine font-medium text-white shadow-sm hover:bg-pine hover:text-white",
      )}
    >
      <NavIcon icon={Icon} active={active} />
      <span className="flex-1 truncate">{item.label}</span>
      {item.count ? (
        <span
          className={cn(
            "min-w-5 rounded-full px-1.5 text-center text-xs font-semibold tabular",
            active ? "bg-white/20 text-white" : "bg-iris text-iris-ink",
          )}
        >
          {item.count}
        </span>
      ) : null}
    </Link>
  );
}

/** Swaps the icon for a spinner while that link's page loads, so the click is acknowledged at once. */
function NavIcon({ icon: Icon, active }: { icon: (typeof ICONS)[NavKey]; active: boolean }) {
  const { pending } = useLinkStatus();
  return pending ? (
    <Loader2 className="size-[18px] shrink-0 animate-spin text-pine" aria-hidden />
  ) : (
    <Icon className="size-[18px] shrink-0" strokeWidth={active ? 2.2 : 1.8} />
  );
}

function ClanSwitcher({ clans, activeClanId, clanLine, isAdmin }: ShellProps) {
  const router = useRouter();
  const active = clans.find((c) => c.id === activeClanId);

  if (!active) {
    return (
      <div className="rounded-xl border border-dashed px-3 py-3 text-sm text-muted-foreground">
        {isAdmin ? (
          <Link href="/admin" className="font-medium text-pine hover:underline">
            Create your first clan
          </Link>
        ) : (
          "You're not in a clan yet"
        )}
      </div>
    );
  }

  async function choose(id: string) {
    if (id === activeClanId) return;
    const result = await switchClan(id);
    if (!result.ok) return toast.error(result.error);
    navigate(router, "/home");
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex w-full items-center gap-3 rounded-xl border bg-card px-3 py-2.5 text-left transition-colors hover:bg-muted aria-expanded:bg-muted">
        <Avatar name={active.name} size="lg" className="rounded-[10px]" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[0.94rem] font-medium text-ink">{active.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{clanLine ?? active.track}</span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[var(--radix-dropdown-menu-trigger-width)] min-w-60">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Your clans</DropdownMenuLabel>
        {clans.map((c) => (
          <DropdownMenuItem key={c.id} onSelect={() => choose(c.id)} className="gap-3 py-2">
            <Avatar name={c.name} size="md" className="rounded-[8px]" />
            <span className="min-w-0 flex-1">
              <span className="block truncate">{c.name}</span>
              <span className="block text-xs text-muted-foreground">
                {c.viaAdmin ? "Admin access" : c.role === "mentor" ? "Mentor" : "Mentee"}
              </span>
            </span>
            {c.id === activeClanId ? <Check className="size-4 text-pine" /> : null}
          </DropdownMenuItem>
        ))}
        {isAdmin ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/admin">Manage clans</Link>
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function UserMenu({ user }: { user: ShellProps["user"] }) {
  const router = useRouter();
  async function signOut() {
    await authClient.signOut();
    navigate(router, "/login");
    router.refresh();
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="mt-1 flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted aria-expanded:bg-muted">
        <Avatar name={user.name} image={user.image} size="md" />
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-sm font-medium text-ink">{user.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="w-56">
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <Settings /> Profile and password
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={signOut}>
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Notifications({ items }: { items: ShellProps["notifications"] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const unread = items.filter((n) => !n.readAt).length;

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next && unread > 0) {
      void markNotificationsRead().then(() => router.refresh());
    }
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
          <Bell className="size-[18px]" />
          {unread > 0 ? (
            <span className="absolute top-1 right-1 grid min-w-4 place-items-center rounded-full bg-late px-1 text-[10px] leading-4 font-semibold text-white tabular">
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[340px] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="text-sm font-semibold text-ink">Notifications</p>
          {unread > 0 ? <span className="text-xs text-muted-foreground">{unread} new</span> : null}
        </div>
        {items.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            Nothing yet. New tasks, reviews and sessions show up here.
          </p>
        ) : (
          <ul className="max-h-[380px] overflow-y-auto py-1">
            {items.map((n) => {
              const body = (
                <div className="flex gap-3 px-4 py-2.5">
                  <span
                    className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-pine")}
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-ink">{n.title}</p>
                    {n.body ? <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{n.body}</p> : null}
                    <p className="mt-1 text-xs text-muted-foreground" suppressHydrationWarning>
                      {timeAgo(new Date(n.createdAt))}
                    </p>
                  </div>
                </div>
              );
              return (
                <li key={n.id}>
                  {n.href ? (
                    <Link href={n.href} onClick={() => onOpenChange(false)} className="block hover:bg-muted">
                      {body}
                    </Link>
                  ) : (
                    body
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
