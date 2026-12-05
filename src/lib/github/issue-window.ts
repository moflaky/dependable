const DAY_MS = 86_400_000;
export const WINDOW_DAYS = 90;
export const PAGE_SIZE = 100;

export interface WindowCount {
  count: number;
  /** True when the page was full and the count is extrapolated rather than exact. */
  estimated: boolean;
}

/**
 * Counts events in the last 90 days from one page of results, newest first.
 *
 * `events` are the dates being counted (created or closed). `cursor` is the field the page
 * is ordered by, which tells us how far back the page reaches. If the page reaches past the
 * window, the count is exact. If a busy repository fills the page inside the window, we scale
 * the count by how much of the window the page covered.
 */
export function countInWindow(
  events: (string | null)[],
  cursor: string[],
  now: Date,
  pageSize = PAGE_SIZE,
): WindowCount {
  const windowStart = now.getTime() - WINDOW_DAYS * DAY_MS;
  const count = events.filter((date) => date && new Date(date).getTime() >= windowStart).length;

  const oldest = cursor.at(-1);
  if (cursor.length < pageSize || !oldest || new Date(oldest).getTime() < windowStart) {
    return { count, estimated: false };
  }

  const coveredDays = Math.max(1, (now.getTime() - new Date(oldest).getTime()) / DAY_MS);
  return { count: Math.round((count * WINDOW_DAYS) / coveredDays), estimated: true };
}
