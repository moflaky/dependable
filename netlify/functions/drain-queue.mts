/**
 * Netlify scheduled function: every hour, ask the app to pre-warm popular packages and drain
 * its refresh queue. The work itself lives in the Next app; this is only a clock.
 *
 * Every run wakes the database, which then stays up for five idle minutes. Running much more
 * often than this would use up the free plan's monthly compute hours.
 */
export default async function drainQueue() {
  const site = process.env.URL;
  const secret = process.env.CRON_SECRET;
  if (!site || !secret) {
    console.warn("[drain-queue] URL or CRON_SECRET not set; skipping.");
    return;
  }

  const response = await fetch(`${site}/api/queue/drain`, {
    method: "POST",
    headers: { authorization: `Bearer ${secret}` },
  });
  console.log(`[drain-queue] ${response.status} ${await response.text()}`);
}

export const config = { schedule: "0 * * * *" };
