/**
 * Netlify scheduled function: every five minutes, ask the app to drain its refresh queue
 * and pre-warm popular packages. The work itself lives in the Next app; this is only a clock.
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

export const config = { schedule: "*/5 * * * *" };
