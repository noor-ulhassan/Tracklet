import { ExternalLink, Play, FileText, Code2, Link2 } from "lucide-react";

function iconFor(url: string) {
  if (/youtu\.?be/.test(url)) return Play;
  if (/github\.com/.test(url)) return Code2;
  if (/docs\.google|drive\.google/.test(url)) return FileText;
  return Link2;
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** The links attached to a task: videos, docs, repos. Opens each in a new tab. */
export function ResourceList({ resources }: { resources: { label: string; url: string }[] }) {
  if (resources.length === 0) return null;
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground">Resources</p>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {resources.map((r, i) => {
          const Icon = iconFor(r.url);
          return (
            <li key={`${r.url}-${i}`}>
              <a
                href={r.url}
                target="_blank"
                rel="noreferrer"
                className="group flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors hover:border-pine/40 hover:bg-pine-wash"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-ink group-hover:bg-white">
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{r.label}</span>
                  <span className="block truncate text-xs text-muted-foreground">{hostOf(r.url)}</span>
                </span>
                <ExternalLink className="size-3.5 shrink-0 text-muted-foreground group-hover:text-pine" />
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
