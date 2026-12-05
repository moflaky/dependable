import { fetchJsonOrNull } from "@/lib/http";
import { encodeForRegistry } from "./package-name";

const DOWNLOADS_API = "https://api.npmjs.org/downloads/range/last-year";
const DAYS_PER_WEEK = 7;

interface DownloadsRange {
  downloads: { day: string; downloads: number }[];
}

/** Weekly download totals, oldest first. The last entry is the most recent full week. */
export type WeeklyDownloads = number[];

/**
 * Buckets daily counts into weeks counted back from the most recent day,
 * so the final bucket is always a complete week. Leftover days at the start are dropped.
 */
export function toWeeklyTotals(daily: number[]): WeeklyDownloads {
  const weeks: number[] = [];
  for (let end = daily.length; end - DAYS_PER_WEEK >= 0; end -= DAYS_PER_WEEK) {
    const week = daily.slice(end - DAYS_PER_WEEK, end);
    weeks.unshift(week.reduce((sum, n) => sum + n, 0));
  }
  return weeks;
}

export async function fetchWeeklyDownloads(name: string): Promise<WeeklyDownloads> {
  const range = await fetchJsonOrNull<DownloadsRange>(
    `${DOWNLOADS_API}/${encodeForRegistry(name)}`,
  );
  return toWeeklyTotals(range?.downloads.map((d) => d.downloads) ?? []);
}
