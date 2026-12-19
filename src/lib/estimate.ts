/** Shared wording for time estimates, so every page says it the same way. */

export type Estimate = { minDays?: number | null; maxDays?: number | null; videoHours?: number | null };

/** "1 day", "4 days", "7 to 15 days", or null when there is no estimate. */
export function formatDays(min?: number | null, max?: number | null): string | null {
  const lo = min ?? max;
  const hi = max ?? min;
  if (lo == null || hi == null) return null;
  if (lo === hi) return lo === 1 ? "1 day" : `${lo} days`;
  return `${lo} to ${hi} days`;
}

/** "About 12 hours of video". Rounded to the half hour, or minutes under an hour. */
export function formatVideo(hours?: number | null): string | null {
  if (hours == null || hours <= 0) return null;
  if (hours < 1) return `About ${Math.max(5, Math.round((hours * 60) / 5) * 5)} minutes of video`;
  const rounded = Math.round(hours * 2) / 2;
  return `About ${rounded % 1 === 0 ? rounded.toFixed(0) : rounded} hours of video`;
}

/** "7 to 15 days, about 12 hours of video". */
export function formatEstimate(e: Estimate): string | null {
  const days = formatDays(e.minDays, e.maxDays);
  const video = formatVideo(e.videoHours);
  if (days && video) return `${days}, ${video.charAt(0).toLowerCase()}${video.slice(1)}`;
  return days ?? video;
}

/** A task's estimate in one short phrase: "Estimated 7 to 15 days", or "About 3 h" for older tasks. */
export function taskEstimate(t: {
  estimateMinDays?: number | null;
  estimateMaxDays?: number | null;
  estimateHours?: number | null;
}): string | null {
  const days = formatDays(t.estimateMinDays, t.estimateMaxDays);
  if (days) return `Estimated ${days}`;
  return t.estimateHours ? `About ${t.estimateHours} h` : null;
}
