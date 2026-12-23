import type { ReactNode } from "react";
import Link from "next/link";
import {
  BookOpen,
  FileCode2,
  GraduationCap,
  Hammer,
  PlayCircle,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { AssignmentStatus, TaskKind } from "@/db/schema";
import { BUCKET_LABEL, STATUS_LABEL, bucketOf, type Bucket } from "@/server/queries/stats";

/* ------------------------------------------------------------ layout -- */

export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-wrap items-start justify-between gap-4 pb-7", className)}>
      <div className="min-w-0 flex-1 basis-72 space-y-1.5">
        <h1 className="font-heading text-[2rem] leading-[1.1] font-semibold tracking-[-0.03em] text-ink">{title}</h1>
        {description ? <p className="max-w-[62ch] text-[0.95rem] text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </header>
  );
}

/** White surface for a block of content. Title row is optional. */
export function Panel({
  title,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("rounded-2xl border bg-card shadow-[0_1px_2px_rgba(14,60,50,0.04),0_8px_24px_-16px_rgba(14,60,50,0.12)]", className)}>
      {title || action ? (
        <div className="flex items-center justify-between gap-3 border-b px-5 py-4">
          {title ? <h2 className="font-heading text-[1.05rem] font-semibold tracking-[-0.01em] text-ink">{title}</h2> : <span />}
          {action}
        </div>
      ) : null}
      <div className={cn(bodyClassName)}>{children}</div>
    </section>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-12 text-center", className)}>
      {Icon ? (
        <div className="mb-4 grid size-11 place-items-center rounded-xl bg-pine-wash text-pine">
          <Icon className="size-5" />
        </div>
      ) : null}
      <p className="font-medium text-ink">{title}</p>
      {children ? <div className="mt-1 max-w-[46ch] text-sm text-muted-foreground">{children}</div> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------ status -- */

const BUCKET_TONE: Record<Bucket, string> = {
  todo: "bg-mint text-mint-ink",
  waiting: "bg-iris text-iris-ink",
  again: "bg-coral text-coral-ink",
  done: "bg-butter text-butter-ink",
};

export function bucketTone(bucket: Bucket) {
  return BUCKET_TONE[bucket];
}

/** Mid-tone fills for bars and dots, where the pale tints would disappear. */
const BUCKET_MARK: Record<Bucket, string> = {
  todo: "bg-mint-ink/45",
  waiting: "bg-iris-ink/55",
  again: "bg-coral-ink/60",
  done: "bg-butter-ink/55",
};

export function bucketMark(bucket: Bucket) {
  return BUCKET_MARK[bucket];
}

export function StatusPill({ status, className }: { status: AssignmentStatus; className?: string }) {
  const bucket = bucketOf(status);
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap",
        BUCKET_TONE[bucket],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current opacity-70" aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function BucketPill({ bucket, className }: { bucket: Bucket; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium whitespace-nowrap",
        BUCKET_TONE[bucket],
        className,
      )}
    >
      {BUCKET_LABEL[bucket]}
    </span>
  );
}

/* -------------------------------------------------------------- kinds -- */

export const KIND_META: Record<TaskKind, { label: string; icon: LucideIcon }> = {
  assignment: { label: "Assignment", icon: FileCode2 },
  reading: { label: "Reading", icon: BookOpen },
  video: { label: "Video", icon: PlayCircle },
  course: { label: "Course", icon: GraduationCap },
  project: { label: "Project", icon: Hammer },
};

export function KindIcon({ kind, className }: { kind: TaskKind; className?: string }) {
  const Icon = KIND_META[kind].icon;
  return <Icon className={cn("size-4", className)} aria-label={KIND_META[kind].label} />;
}

/* ------------------------------------------------------------- people -- */

const AVATAR_TINTS = [
  "bg-mint text-mint-ink",
  "bg-iris text-iris-ink",
  "bg-coral text-coral-ink",
  "bg-butter text-butter-ink",
  "bg-pine-wash text-pine-deep",
];

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return ((parts[0][0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

function tintFor(seed: string) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_TINTS[h % AVATAR_TINTS.length];
}

export function Avatar({
  name,
  image,
  size = "md",
  className,
}: {
  name: string;
  image?: string | null;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const dims = { sm: "size-6 text-[10px]", md: "size-8 text-xs", lg: "size-10 text-sm", xl: "size-14 text-lg" }[size];
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={image} alt="" className={cn("shrink-0 rounded-full object-cover", dims, className)} />;
  }
  return (
    <span
      aria-hidden
      className={cn("grid shrink-0 place-items-center rounded-full font-semibold", dims, tintFor(name), className)}
    >
      {initials(name)}
    </span>
  );
}

/* ------------------------------------------------------------- numbers -- */

/** A number that leads somewhere, for the row at the top of the home pages. */
export function StatLink({
  href,
  label,
  value,
  hint,
  icon: Icon,
  iconTone = "bg-pine-wash text-pine",
  tone,
}: {
  href: string;
  label: string;
  value: ReactNode;
  hint: ReactNode;
  icon: LucideIcon;
  iconTone?: string;
  tone?: string;
}) {
  return (
    <Link href={href} className="group flex flex-col rounded-2xl border bg-card p-4 transition-colors hover:border-pine/50">
      <span className="flex items-start justify-between gap-2">
        <span className="text-sm leading-snug font-medium text-muted-foreground">{label}</span>
        <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg lg:max-xl:hidden", iconTone)}>
          <Icon className="size-4" aria-hidden />
        </span>
      </span>
      <span className={cn("mt-auto pt-1 font-heading text-3xl font-semibold tracking-tight text-ink tabular", tone)}>{value}</span>
      <span className="mt-1 text-xs text-muted-foreground transition-colors group-hover:text-pine">{hint}</span>
    </Link>
  );
}

export function Stat({
  label,
  value,
  hint,
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1.5 font-heading text-[2.1rem] leading-none font-semibold tracking-[-0.03em] text-ink tabular">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
