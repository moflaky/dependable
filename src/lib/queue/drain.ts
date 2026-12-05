import type { QueueItem, QueueStore } from "@/lib/db/queue-store";
import type { ReportResult } from "@/lib/report/load-report";

export interface DrainDependencies {
  queue: QueueStore;
  /** Refreshes one package from upstream. */
  refresh: (name: string) => Promise<ReportResult>;
  /** Runs once per claimed batch before its refreshes, e.g. to fetch shared data in bulk. */
  prepare?: (names: string[]) => Promise<void>;
  /** Checked before every batch: whether there is upstream budget to spend. */
  canSpend: () => Promise<boolean>;
  /** Milliseconds, for the deadline. */
  clock: () => number;
}

export interface DrainOptions {
  /** Packages fetched at once. Each one is about five upstream requests. */
  concurrency?: number;
  /** Stop claiming new work after this long, to finish inside a serverless time limit. */
  deadlineMs?: number;
  maxAttempts?: number;
}

export interface DrainSummary {
  refreshed: string[];
  /** Given up on: not on npm, or failed `maxAttempts` times. */
  dropped: string[];
  retried: string[];
  stoppedBy: "empty" | "budget" | "deadline";
}

/**
 * Works through the refresh queue a few packages at a time until it's empty, the
 * deadline passes, or the upstream budget runs low. Claimed work is never lost:
 * anything that fails goes back on the queue until it runs out of attempts.
 */
export async function drainQueue(
  { queue, refresh, prepare, canSpend, clock }: DrainDependencies,
  { concurrency = 4, deadlineMs = 8_000, maxAttempts = 3 }: DrainOptions = {},
): Promise<DrainSummary> {
  const summary: DrainSummary = { refreshed: [], dropped: [], retried: [], stoppedBy: "empty" };
  const started = clock();

  const settle = async (item: QueueItem) => {
    const status = await refresh(item.name).then(
      (result) => result.status,
      () => "unavailable" as const,
    );
    if (status === "ok") summary.refreshed.push(item.name);
    else if (status === "unavailable" && item.attempts + 1 < maxAttempts) {
      await queue.retry(item);
      summary.retried.push(item.name);
    } else summary.dropped.push(item.name);
  };

  for (;;) {
    if (clock() - started >= deadlineMs) return { ...summary, stoppedBy: "deadline" };
    if (!(await canSpend())) return { ...summary, stoppedBy: "budget" };
    const batch = await queue.claim(concurrency);
    if (batch.length === 0) return summary;
    await prepare?.(batch.map((item) => item.name)).catch(() => {});
    await Promise.all(batch.map(settle));
  }
}
