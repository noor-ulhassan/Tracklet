"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

// One hue, light to dark: zero sits on the muted surface, then four pine steps.
const STEPS = ["bg-[#eef2ef]", "bg-[#cfe5dc]", "bg-[#8dbfae]", "bg-[#3f8a76]", "bg-[#0e5a4e]"];
const step = (n: number) => (n <= 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : n <= 4 ? 3 : 4);

/**
 * Weeks run left to right, Monday at the top. Hovering or focusing a day shows
 * its count in the readout above the grid.
 */
export function ActivityGrid({
  weeks,
  monthLabels,
}: {
  weeks: { day: string; label: string; count: number; future: boolean }[][];
  monthLabels: { index: number; label: string }[];
}) {
  const [focus, setFocus] = useState<{ label: string; count: number } | null>(null);
  const activeDays = weeks.flat().filter((d) => d.count > 0).length;

  return (
    <div>
      <p className="mb-3 h-5 text-sm text-muted-foreground" aria-live="polite">
        {focus
          ? `${focus.label}: ${focus.count === 0 ? "nothing logged" : `${focus.count} ${focus.count === 1 ? "update" : "updates"}`}`
          : `Active on ${activeDays} ${activeDays === 1 ? "day" : "days"} in the last ${weeks.length} weeks`}
      </p>
      <div className="overflow-x-auto pb-1">
        <div className="inline-grid gap-1" style={{ gridTemplateColumns: `20px repeat(${weeks.length}, 14px)` }}>
          <span />
          {weeks.map((_, i) => {
            const m = monthLabels.find((l) => l.index === i);
            return (
              <span key={i} className="h-4 text-[10px] leading-4 whitespace-nowrap text-muted-foreground">
                {m?.label ?? ""}
              </span>
            );
          })}
          {Array.from({ length: 7 }, (_, row) => (
            <Row key={row} row={row} weeks={weeks} onFocus={setFocus} />
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
        Less
        {STEPS.map((c) => (
          <span key={c} className={cn("size-3 rounded-[3px]", c)} />
        ))}
        More
      </div>
    </div>
  );
}

function Row({
  row,
  weeks,
  onFocus,
}: {
  row: number;
  weeks: { day: string; label: string; count: number; future: boolean }[][];
  onFocus: (v: { label: string; count: number } | null) => void;
}) {
  const names = ["Mon", "", "Wed", "", "Fri", "", ""];
  return (
    <>
      <span className="text-[10px] leading-[14px] text-muted-foreground">{names[row]}</span>
      {weeks.map((week, col) => {
        const d = week[row];
        if (!d || d.future) return <span key={col} className="size-[14px]" />;
        return (
          <button
            key={col}
            type="button"
            aria-label={`${d.label}: ${d.count} ${d.count === 1 ? "update" : "updates"}`}
            onMouseEnter={() => onFocus(d)}
            onMouseLeave={() => onFocus(null)}
            onFocus={() => onFocus(d)}
            onBlur={() => onFocus(null)}
            className={cn("size-[14px] rounded-[3px] outline-offset-1", STEPS[step(d.count)])}
          />
        );
      })}
    </>
  );
}
