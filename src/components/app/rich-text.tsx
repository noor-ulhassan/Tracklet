import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const URL_RE = /(https?:\/\/[^\s)]+)/g;

function linkify(text: string): ReactNode[] {
  return text.split(URL_RE).map((part, i) =>
    i % 2 === 1 ? (
      <a key={i} href={part} target="_blank" rel="noreferrer" className="break-all text-pine underline underline-offset-2 hover:text-pine-deep">
        {part.replace(/^https?:\/\//, "").replace(/\/$/, "")}
      </a>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

/**
 * Plain text with just enough structure: blank lines split paragraphs, lines
 * starting with "-" or "*" become a bullet list, and links are clickable.
 * No HTML is ever rendered from user input.
 */
export function RichText({ text, className }: { text: string | null | undefined; className?: string }) {
  if (!text?.trim()) return null;
  const blocks = text.replace(/\r\n/g, "\n").trim().split(/\n{2,}/);
  return (
    <div className={cn("space-y-3 text-[0.95rem] leading-relaxed text-ink/90", className)}>
      {blocks.map((block, i) => {
        const lines = block.split("\n").filter((l) => l.trim());
        const isList = lines.every((l) => /^\s*[-*]\s+/.test(l));
        if (isList) {
          return (
            <ul key={i} className="space-y-1.5">
              {lines.map((l, j) => (
                <li key={j} className="flex gap-2.5">
                  <span className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-pine/60" aria-hidden />
                  <span>{linkify(l.replace(/^\s*[-*]\s+/, ""))}</span>
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i} className="whitespace-pre-line">
            {linkify(block)}
          </p>
        );
      })}
    </div>
  );
}
