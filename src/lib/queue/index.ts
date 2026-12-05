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
import { FRESH_FOR_MS, loadReport } from "@/lib/report/load-report";
import { ALTERNATIVE_GROUPS } from "@/lib/similar/groups";
import { drainQueue, type DrainSummary } from "./drain";
import { pickPrewarm } from "./prewarm";

/** Past this, new background work is refused rather than queued behind hours of backlog. */
const MAX_QUEUE = 5_000;
/** Keep well inside a serverless function's time limit (10 s on Netlify's free plan). */
export const DEADLINE_MS = 7_000;
const PREWARM_BATCH = 40;
/** Packages refreshed at once. Their downloads arrive in one bulk request per batch. */
const CONCURRENCY = 8;
const POPULAR = [...new Set(ALTERNATIVE_GROUPS.flatMap((group) => group.packages))];

/**
 * Queues packages for a background refresh. Draining happens elsewhere: pages waiting on the
 * queue call the pump route, and a scheduled function drains every few minutes. (Not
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
 * One run of the background worker: drain what's queued, then, if there's budget and time
 * left, queue popular and long-unchecked packages for the next run.
 */
export async function runQueueJob({
  prewarm = false,
  deadlineMs = DEADLINE_MS,
} = {}): Promise<QueueJobSummary> {
  const { reports, queue, guard } = await getStores();
  const now = new Date();
  await guard.prune(new Date(now.getTime() - 86_400_000).toISOString()).catch(() => {});

  let batchDownloads = new Map<string, WeeklyDownloads>();
  const downloads = async (name: string) => batchDownloads.get(name) ?? fetchWeeklyDownloads(name);

  const summary = await drainQueue(
    {
      queue,
      prepare: async (names) => {
        batchDownloads = await fetchWeeklyDownloadsBulk(names.map(normalizePackageName));
      },
      refresh: async (name) => loadReport(name, await dependencies("background", { downloads })),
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

  let prewarmed = 0;
  if (prewarm && summary.stoppedBy === "empty") {
    const cutoff = new Date(now.getTime() - FRESH_FOR_MS).toISOString();
    const [stored, stalest] = await Promise.all([
      reports.findMany(POPULAR),
      reports.stalest(cutoff, PREWARM_BATCH),
    ]);
    const names = pickPrewarm({ popular: POPULAR, stored, stalest, now, limit: PREWARM_BATCH });
    await queue.enqueue(names, QUEUE_PRIORITY.prewarm, now.toISOString());
    prewarmed = names.length;
  }

  return { ...summary, prewarmed };
}
