import "server-only";
import { headers } from "next/headers";
import { getStores } from "@/lib/db";
import type { GitHubApi } from "@/lib/github/client";
import type { RateLimitReading } from "@/lib/github/rate-limit";
import { clientKey } from "./client-key";
import {
  chooseGitHubApi,
  FETCH_WINDOW_MS,
  FETCHES_PER_WINDOW,
  PUMPS_PER_WINDOW,
  REPO_REPORTS_PER_WINDOW,
  windowStart,
  type Priority,
} from "./policy";

const LIMITS = {
  package: FETCHES_PER_WINDOW,
  repo: REPO_REPORTS_PER_WINDOW,
  pump: PUMPS_PER_WINDOW,
} as const;

/** Which GitHub API work at this priority may use right now, or null to stay off GitHub. */
export async function githubApiFor(priority: Priority): Promise<GitHubApi | null> {
  try {
    const { guard } = await getStores();
    const [graphql, core] = await Promise.all([guard.budget("graphql"), guard.budget("core")]);
    return chooseGitHubApi({ graphql, core }, priority, new Date());
  } catch {
    return "graphql"; // Unknown budget: let GitHub's own response be the judge.
  }
}

/**
 * Whether the visitor making this request may start upstream work of this kind.
 * Counts the attempt either way. Fails open: if the database is down, people still get
 * reports, and GitHub's own limits (with the REST fallback) remain the last line.
 */
export async function admit(kind: keyof typeof LIMITS): Promise<boolean> {
  const key = `${kind}:${clientKey(await headers())}`;
  const now = new Date();
  try {
    const { guard } = await getStores();
    const [hits, api] = await Promise.all([
      guard.hit(key, windowStart(now, FETCH_WINDOW_MS)),
      githubApiFor("interactive"),
    ]);
    return hits <= LIMITS[kind] && api !== null;
  } catch (error) {
    console.error("[dependable] admission check failed, allowing", error);
    return true;
  }
}

/** Saves GitHub's latest rate-limit reading. Best effort: a missed reading costs nothing. */
export function recordRateLimit(reading: RateLimitReading): void {
  getStores()
    .then(({ guard }) => guard.recordBudget(reading))
    .catch((error) => console.error("[dependable] couldn't record rate limit", error));
}
