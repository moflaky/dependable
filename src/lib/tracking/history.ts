import type { Verdict } from "@/lib/health/types";

/**
 * A month of daily totals, kept in the visitor's browser so the dashboard can draw a
 * trend without the server remembering anyone. Counts only: no package or repo names.
 */

export const HISTORY_KEY = "dependable:history:v1";
export const HISTORY_DAYS = 30;
/** Fewer days than this isn't a trend yet. */
export const TREND_FROM = 3;

export type Snapshot = { day: string } & Record<Verdict, number>;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const count = (value: unknown) =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;

/** Reads stored history defensively, oldest first, one entry per day. */
export function parseHistory(raw: string | null): Snapshot[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const byDay = new Map<string, Snapshot>();
    for (const entry of value) {
      if (!entry || typeof entry !== "object") continue;
      const { day, avoid, caution, healthy } = entry as Record<string, unknown>;
      const counts = [count(avoid), count(caution), count(healthy)];
      if (typeof day !== "string" || !DAY.test(day) || counts.includes(null)) continue;
      const [a, c, h] = counts as number[];
      byDay.set(day, { day, avoid: a, caution: c, healthy: h });
    }
    return [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day)).slice(-HISTORY_DAYS);
  } catch {
    return [];
  }
}

/** The visitor's own calendar day, not UTC's: "today" should mean their today. */
const dayOf = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");

/** Today's totals replace any earlier ones from today; anything over a month old drops off. */
export function recordSnapshot(
  history: Snapshot[],
  counts: Record<Verdict, number>,
  now: Date,
): Snapshot[] {
  const today = dayOf(now);
  const start = new Date(now);
  start.setDate(start.getDate() - (HISTORY_DAYS - 1));
  const oldest = dayOf(start);
  return [
    ...history.filter((s) => s.day !== today && s.day >= oldest),
    { day: today, avoid: counts.avoid, caution: counts.caution, healthy: counts.healthy },
  ];
}

/** "Need a look" per day, for the trend line. */
export const needsALook = (history: Snapshot[]) => history.map((s) => s.avoid + s.caution);
