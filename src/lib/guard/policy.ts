import type { GitHubApi } from "@/lib/github/client";
import type { RateLimitReading } from "@/lib/github/rate-limit";

/**
 * Who gets to spend upstream requests, and when. Pure, so every threshold is tested.
 *
 * Cached reports are free and never limited. These rules only apply to work that would
 * go upstream: fetching a package nobody has checked recently.
 */

export const FETCH_WINDOW_MS = 10 * 60_000;
/** Uncached package reports one visitor can trigger per window. A real person rarely gets close. */
export const FETCHES_PER_WINDOW = 30;
/** Repository reports one visitor can start per window. Each can queue 150 packages. */
export const REPO_REPORTS_PER_WINDOW = 5;

/**
 * Queue drains one visitor can request per window, from a page waiting on queued packages.
 * About one every three seconds: enough to keep one open tab moving.
 */
export const PUMPS_PER_WINDOW = 200;

/**
 * GitHub requests we always keep in reserve, per hourly budget. Background work (the queue,
 * pre-warming) stops well before people do, so a busy queue never blocks a visitor.
 */
export const RESERVE = { interactive: 200, background: 1_500 } as const;
export type Priority = keyof typeof RESERVE;

/** Start of the fixed window containing `now`, as an ISO string (a stable counter key). */
export function windowStart(now: Date, windowMs = FETCH_WINDOW_MS): string {
  return new Date(Math.floor(now.getTime() / windowMs) * windowMs).toISOString();
}

/** Whether a budget can take more work. Unknown or already-reset budgets are assumed full. */
export function hasBudget(
  reading: RateLimitReading | null,
  priority: Priority,
  now: Date,
): boolean {
  if (!reading || new Date(reading.resetAt).getTime() <= now.getTime()) return true;
  return reading.remaining > RESERVE[priority];
}

/**
 * GraphQL while it lasts, then REST (a separate budget, fewer signals), then nothing:
 * `null` means "don't go upstream now; serve what's stored and queue the rest".
 */
export function chooseGitHubApi(
  budgets: { graphql: RateLimitReading | null; core: RateLimitReading | null },
  priority: Priority,
  now: Date,
): GitHubApi | null {
  if (hasBudget(budgets.graphql, priority, now)) return "graphql";
  if (hasBudget(budgets.core, priority, now)) return "rest";
  return null;
}
