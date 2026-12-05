import { admit } from "@/lib/guard";
import { runQueueJob } from "@/lib/queue";

/** Shorter than the scheduled drain, so a waiting page gets frequent progress. */
const PUMP_DEADLINE_MS = 4_000;

/**
 * Drains a little of the refresh queue on behalf of a page that is waiting on it.
 * Public, so it's limited per visitor, and it only ever works through what's already
 * queued, at background priority, so it can't be used to spend budget on anything else.
 */
export async function POST() {
  if (!(await admit("pump"))) return Response.json({ refreshed: 0 }, { status: 429 });
  const summary = await runQueueJob({ deadlineMs: PUMP_DEADLINE_MS });
  return Response.json({ refreshed: summary.refreshed.length, stoppedBy: summary.stoppedBy });
}
