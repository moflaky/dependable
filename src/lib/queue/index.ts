import "server-only";
import { revalidateTag } from "next/cache";
import { getStores } from "@/lib/db";
import type { QueuePriority } from "@/lib/db/queue-store";
import { QUEUE_PRIORITY } from "@/lib/db/queue-store";
import { githubApiFor } from "@/lib/guard";
import {
  fetchWeeklyDownloads,
  fetchWeeklyDownloadsBulk,
  type WeeklyDownloads,
} from "@/lib/npm/downloads";
import { normalizePackageName } from "@/lib/npm/package-name";
import { dependencies } from "@/lib/report/dependencies";
import { loadReport } from "@/lib/report/load-report";
import { ALTERNATIVE_GROUPS } from "@/lib/similar/groups";
import { drainQueue, type DrainSummary } from "./drain";
import { pickPrewarm, REFRESH_AFTER_MS } from "./prewarm";

/** Past this, new background work is refused rather than queued behind hours of backlog. */
const MAX_QUEUE = 5_000;
const DEADLINE_MS = 7_000;
/**
 * The scheduled run has more to get through. The function calling it is cut off at 30 s,
 * so leave room for a cold start and for the last batch to finish.
 */
export const SCHEDULED_DEADLINE_MS = 20_000;
/**
 * Most packages one run queues. An hourly run needs about 40 to keep the popular ones
 * fresh; the rest of the room goes to whatever has gone longest unchecked.
 */
const PREWARM_BATCH = 120;
/** Packages refreshed at once. Their downloads arrive in one bulk request per batch. */
const CONCURRENCY = 8;
const POPULAR = [...new Set(ALTERNATIVE_GROUPS.flatMap((group) => group.packages))];

/**
 * Queues packages for a background refresh. Draining happens elsewhere: pages waiting on the
 * queue call the pump route, and a scheduled function drains every hour. (Not
 * `after()` here: under Cache Components, work scheduled during a render runs in the
 * prerender's context, where fetch is rejected.) Best effort: if the queue is down, the
 * next visit tries again.
 */
export async function enqueueRefresh(names: string[], priority: QueuePriority): Promise<void> {
  try {
    const { queue } = await getStores();
    if (priority !== QUEUE_PRIORITY.visitor && (await queue.size()) >= MAX_QUEUE) return;
    await queue.enqueue(names, priority, new Date().toISOString());
  } catch (error) {
    console.error("[dependable] couldn't queue a refresh", error);
  }
}

export interface QueueJobSummary extends DrainSummary {
  prewarmed: number;
}

/**
 * One run of the background worker: with `prewarm`, first queue popular and long-unchecked
 * packages, then drain what's queued. Both happen in one run so the database can sleep in
 * between. What the deadline cuts off waits for the next run, or for a waiting page.
 */
export async function runQueueJob({
  prewarm = false,
  deadlineMs = DEADLINE_MS,
} = {}): Promise<QueueJobSummary> {
  const { reports, queue, guard } = await getStores();
  const now = new Date();
  await guard.prune(new Date(now.getTime() - 86_400_000).toISOString()).catch(() => {});

  let prewarmed = 0;
  if (prewarm) {
    const cutoff = new Date(now.getTime() - REFRESH_AFTER_MS).toISOString();
    const [stored, stalest] = await Promise.all([
      reports.fetchTimes(POPULAR),
      reports.stalest(cutoff, PREWARM_BATCH),
    ]);
    const names = pickPrewarm({ popular: POPULAR, stored, stalest, now, limit: PREWARM_BATCH });
    await queue.enqueue(names, QUEUE_PRIORITY.prewarm, now.toISOString());
    prewarmed = names.length;
  }

  let batchDownloads = new Map<string, WeeklyDownloads>();
  const downloads = async (name: string) => batchDownloads.get(name) ?? fetchWeeklyDownloads(name);

  const summary = await drainQueue(
    {
      queue,
      prepare: async (names) => {
        batchDownloads = await fetchWeeklyDownloadsBulk(names.map(normalizePackageName));
      },
      refresh: async (name) =>
        loadReport(name, await dependencies("background", { downloads }), {
          freshForMs: REFRESH_AFTER_MS,
        }),
      canSpend: async () => (await githubApiFor("background")) !== null,
      clock: () => Date.now(),
    },
    { deadlineMs, concurrency: CONCURRENCY },
  );

  for (const name of summary.refreshed) {
    try {
      revalidateTag(`package:${name}`, "max");
    } catch {
      // Outside a request that can revalidate: short cache lives cover it.
    }
  }

  return { ...summary, prewarmed };
}
