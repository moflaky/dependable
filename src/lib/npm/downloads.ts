import { fetchJson, fetchJsonOrNull } from "@/lib/http";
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

/** npm's bulk endpoint takes at most 128 packages, and no scoped ones. */
export const BULK_LIMIT = 128;

type BulkRange = Record<string, DownloadsRange | null>;

export function fromBulk(response: BulkRange): Map<string, WeeklyDownloads> {
  const weekly = new Map<string, WeeklyDownloads>();
  for (const [name, range] of Object.entries(response)) {
    if (range) weekly.set(name, toWeeklyTotals(range.downloads.map((d) => d.downloads)));
  }
  return weekly;
}

/**
 * Weekly downloads for many packages in as few requests as possible. The downloads API is
 * npm's most tightly rate-limited endpoint, so a queue drain asks for its whole batch at
 * once. Scoped packages aren't supported in bulk and are left out of the result.
 */
export async function fetchWeeklyDownloadsBulk(
  names: string[],
): Promise<Map<string, WeeklyDownloads>> {
  const unscoped = [...new Set(names.filter((name) => !name.startsWith("@")))];
  const chunks: string[][] = [];
  for (let i = 0; i < unscoped.length; i += BULK_LIMIT) {
    chunks.push(unscoped.slice(i, i + BULK_LIMIT));
  }
  // A single name gets the single-package response shape, so it isn't worth a bulk call.
  const results = await Promise.all(
    chunks
      .filter((chunk) => chunk.length > 1)
      .map((chunk) => fetchJson<BulkRange>(`${DOWNLOADS_API}/${chunk.join(",")}`)),
  );
  return new Map(results.flatMap((response) => [...fromBulk(response)]));
}
