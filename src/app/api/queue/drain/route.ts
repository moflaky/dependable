import { timingSafeEqual } from "node:crypto";
import { runQueueJob, SCHEDULED_DEADLINE_MS } from "@/lib/queue";

/** Constant-time, so the secret can't be guessed a character at a time from response timings. */
function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization");
  if (!secret || !given) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(given);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** Runs one pass of the background worker. Called every hour by a scheduled function. */
export async function POST(request: Request) {
  if (!authorized(request)) return new Response("Unauthorized", { status: 401 });
  const summary = await runQueueJob({ prewarm: true, deadlineMs: SCHEDULED_DEADLINE_MS });
  return Response.json(summary);
}
