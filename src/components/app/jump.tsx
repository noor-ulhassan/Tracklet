"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { navigate } from "@/components/app/nav-progress";

type Item = { label: string; hint?: string; href: string; group: string };

/** Search box that jumps to a page, mentee or task. Opens with Ctrl+K or the sidebar button. */
export function Jump({ pages, canSearchPeople, open, onOpenChange }: { pages: { label: string; href: string }[]; canSearchPeople: boolean; open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [loaded, setLoaded] = useState<Item[] | null>(null);
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch("/api/jump")
      .then((r) => r.json())
      .then((d) => !cancelled && setLoaded(d.items))
      .catch(() => !cancelled && setLoaded([]));
    return () => {
      cancelled = true;
    };
  }, [open]);

  const results = useMemo(() => {
    const all: Item[] = [...pages.map((p) => ({ ...p, group: "Pages" })), ...(loaded ?? [])];
    const q = query.trim().toLowerCase();
    const hits = q ? all.filter((i) => `${i.label} ${i.hint ?? ""}`.toLowerCase().includes(q)) : all.filter((i) => i.group === "Pages");
    return hits.slice(0, 12);
  }, [pages, loaded, query]);

  function go(item: Item | undefined) {
    if (!item) return;
    onOpenChange(false);
    navigate(router, item.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = (active + (e.key === "ArrowDown" ? 1 : -1) + results.length) % Math.max(results.length, 1);
      setActive(next);
      listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(results[active]);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setQuery("");
          setActive(0);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent showCloseButton={false} className="top-[18%] translate-y-0 gap-0 p-0 sm:max-w-lg">
        <DialogTitle className="sr-only">Search</DialogTitle>
        <div className="flex items-center gap-2.5 border-b px-4">
          <Search className="size-4 text-muted-foreground" aria-hidden />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder={canSearchPeople ? "Search mentees, tasks and pages" : "Search your tasks and pages"}
            aria-label="Search"
            className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
        <ul ref={listRef} className="max-h-80 overflow-y-auto p-1.5" role="listbox">
          {results.length === 0 ? (
            <li className="px-3 py-6 text-center text-sm text-muted-foreground">{loaded === null ? "Loading" : "Nothing matches that."}</li>
          ) : (
            results.map((item, i) => (
              <li key={`${item.href}-${i}`} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  onMouseMove={() => setActive(i)}
                  onClick={() => go(item)}
                  className={cn("flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm", i === active && "bg-muted")}
                >
                  <span className="truncate text-ink">{item.label}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{item.group === "Pages" ? "Page" : (item.hint ?? item.group)}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
