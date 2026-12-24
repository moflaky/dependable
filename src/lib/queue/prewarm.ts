import type { FetchTime } from "@/lib/db/store";
import { FRESH_FOR_MS } from "@/lib/report/load-report";

/**
 * How often the scheduled drain runs; matches the cron line in
 * `netlify/functions/drain-queue.mts`. Not more often: the database only sleeps, and stops
 * using its monthly compute hours, after five quiet minutes.
 */
export const SCHEDULE_MS = 60 * 60 * 1000;

/**
 * The age at which the background worker refetches: anything that would expire before the
 * next scheduled run.
 */
export const REFRESH_AFTER_MS = FRESH_FOR_MS - SCHEDULE_MS;

export interface PrewarmInput {
  /** Packages people are likely to look at: every curated alternative. */
  popular: string[];
  /** What the store already has for those. */
  stored: FetchTime[];
  /** The oldest stored packages overall. */
  stalest: string[];
  now: Date;
  limit: number;
}

/**
 * What to refresh while nobody is waiting: popular packages that are missing or about to go
 * stale first, so the first visitor gets a cached page, then whatever has gone longest unchecked.
 */
export function pickPrewarm({ popular, stored, stalest, now, limit }: PrewarmInput): string[] {
  const freshSince = now.getTime() - REFRESH_AFTER_MS;
  const fresh = new Set(
    stored.filter((p) => new Date(p.fetchedAt).getTime() > freshSince).map((p) => p.name),
  );
  const due = popular.filter((name) => !fresh.has(name));
  return [...new Set([...due, ...stalest])].slice(0, limit);
}
