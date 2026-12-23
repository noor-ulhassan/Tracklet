import { cn } from "@/lib/utils";

/**
 * Loading placeholders shaped like the real pages, so the layout doesn't jump when data arrives.
 * Each route's loading.tsx puts these together.
 */

export function Bone({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-muted", className)} />;
}

export function LoadingPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-6" role="status" aria-live="polite">
      {children}
      <span className="sr-only">Loading</span>
    </div>
  );
}

export function SkHeader({ action = true, sub = true }: { action?: boolean; sub?: boolean }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-3">
        <Bone className="h-9 w-64 max-w-full rounded-lg" />
        {sub ? <Bone className="h-4 w-80 max-w-full" /> : null}
      </div>
      {action ? <Bone className="h-9 w-32 rounded-lg" /> : null}
    </div>
  );
}

export function SkStats({ count = 4 }: { count?: number }) {
  return (
    <div className={cn("grid grid-cols-2 gap-3", count === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-2xl border bg-card p-4">
          <Bone className="h-3.5 w-24 max-w-full" />
          <Bone className="mt-4 h-8 w-14 rounded-lg" />
          <Bone className="mt-2 h-3 w-28 max-w-full" />
        </div>
      ))}
    </div>
  );
}

export function SkTabs({ count = 4 }: { count?: number }) {
  return (
    <div className="flex gap-2 overflow-hidden">
      {Array.from({ length: count }, (_, i) => (
        <Bone key={i} className={cn("h-9 shrink-0 rounded-lg", i === 0 ? "w-28" : "w-24")} />
      ))}
    </div>
  );
}

export function SkList({ rows = 5, title = true }: { rows?: number; title?: boolean }) {
  return (
    <div className="rounded-2xl border bg-card">
      {title ? (
        <div className="border-b px-5 py-4">
          <Bone className="h-5 w-40" />
        </div>
      ) : null}
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 border-b px-5 py-4 last:border-b-0">
          <Bone className="size-9 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-2">
            <Bone className={cn("h-4", i % 2 ? "w-2/5" : "w-1/2")} />
            <Bone className="h-3 w-1/4" />
          </div>
          <Bone className="hidden h-6 w-20 rounded-full sm:block" />
        </div>
      ))}
    </div>
  );
}

export function SkCards({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-2xl border bg-card p-5">
          <div className="flex items-center gap-3">
            <Bone className="size-10 rounded-full" />
            <div className="flex-1 space-y-2">
              <Bone className="h-4 w-32" />
              <Bone className="h-3 w-20" />
            </div>
          </div>
          <Bone className="mt-5 h-2 w-full rounded-full" />
          <div className="mt-4 flex gap-2">
            <Bone className="h-6 w-16 rounded-full" />
            <Bone className="h-6 w-20 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkPanel({ lines = 4, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn("rounded-2xl border bg-card p-5", className)}>
      <Bone className="h-5 w-36" />
      <div className="mt-4 space-y-3">
        {Array.from({ length: lines }, (_, i) => (
          <Bone key={i} className={cn("h-3.5", ["w-full", "w-11/12", "w-4/5", "w-2/3"][i % 4])} />
        ))}
      </div>
    </div>
  );
}

/** Main column plus a narrower side column, as on home and detail pages. */
export function SkSplit({ main, side }: { main: React.ReactNode; side: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-6">{main}</div>
      <div className="space-y-6">{side}</div>
    </div>
  );
}

export function SkProfile() {
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-2xl border bg-card p-5">
      <Bone className="size-14 rounded-full" />
      <div className="flex-1 space-y-2">
        <Bone className="h-6 w-48 rounded-lg" />
        <Bone className="h-3.5 w-64 max-w-full" />
      </div>
      <Bone className="h-9 w-32 rounded-lg" />
    </div>
  );
}
