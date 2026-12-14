"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal, Search } from "lucide-react";
import { Avatar, Panel } from "@/components/app/bits";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useAction } from "@/lib/use-action";
import { setWorkspaceRole } from "@/server/actions/account";
import { useResetLink } from "@/features/people/copy-link";

export type WorkspaceUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  isAdmin: boolean;
  clans: { role: "mentor" | "mentee"; clanName: string }[];
};

export function PeoplePanel({ users, viewerId }: { users: WorkspaceUser[]; viewerId: string }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [pending, act] = useAction();
  const reset = useResetLink();

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
  }, [users, query]);

  return (
    <Panel
      title={`People (${users.length})`}
      action={
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or email"
            aria-label="Search people"
            className="h-8 w-44 pl-8 sm:w-60"
          />
        </div>
      }
    >
      {shown.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">No one matches &ldquo;{query.trim()}&rdquo;.</p>
      ) : (
        <ul className="divide-y">
          {shown.map((u) => (
            <li key={u.id} className="flex items-start gap-3 px-5 py-3.5">
              <Avatar name={u.name} image={u.image} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="truncate font-medium text-ink">{u.name}</span>
                  {u.isAdmin ? (
                    <span className="inline-flex h-5 items-center rounded-full bg-iris px-2 text-xs font-medium text-iris-ink">
                      Admin
                    </span>
                  ) : null}
                </p>
                <p className="truncate text-sm text-muted-foreground">{u.email}</p>
                {u.clans.length > 0 ? (
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {u.clans.map((c) => (
                      <li
                        key={`${c.clanName}-${c.role}`}
                        className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground"
                      >
                        {c.role === "mentor" ? "Mentor" : "Mentee"} in {c.clanName}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-sm" disabled={pending || reset.pending} aria-label={`Actions for ${u.name}`}>
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {u.id === viewerId ? null : (
                    <DropdownMenuItem
                      onSelect={() =>
                        act(() => setWorkspaceRole({ userId: u.id, role: u.isAdmin ? "member" : "admin" }), {
                          onSuccess: () => router.refresh(),
                        })
                      }
                    >
                      {u.isAdmin ? "Remove admin" : "Make admin"}
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onSelect={() => reset.create({ userId: u.id }, u.name)}>
                    Make reset link
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ))}
        </ul>
      )}
      {reset.dialog}
    </Panel>
  );
}
