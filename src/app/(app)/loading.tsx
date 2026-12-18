export default function Loading() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading">
      <div className="space-y-3">
        <div className="h-4 w-40 animate-pulse rounded bg-muted" />
        <div className="h-10 w-3/4 max-w-xl animate-pulse rounded-lg bg-muted" />
      </div>
      <div className="h-24 animate-pulse rounded-2xl border bg-card" />
      <div className="h-64 animate-pulse rounded-2xl border bg-card" />
    </div>
  );
}
