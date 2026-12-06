import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { getStores } from "@/lib/db";
import { QUEUE_PRIORITY } from "@/lib/db/queue-store";
import { admit } from "@/lib/guard";
import { searchCandidates } from "@/lib/npm/search";
import { enqueueRefresh } from "@/lib/queue";
import { findSimilar, type Similar } from "@/lib/similar/find-similar";
import { dependencies } from "./dependencies";
import { loadReport, needsRefresh, type ReportResult } from "./load-report";

export type { Similar } from "@/lib/similar/find-similar";
export type { PackageReport, ReportResult } from "./load-report";

/**
 * The cache stack, outermost first:
 *   1. Netlify's CDN and Next's `use cache` (this function), per package, for an hour.
 *   2. Postgres, which survives deploys and cold starts, fresh for six hours.
 *   3. The npm, GitHub, and OSV APIs, only when both of the above miss, and only in
 *      `refresh` mode, which callers enter through `resolveReport`'s admission check.
 */
export async function getReport(
  name: string,
  mode: "stored" | "refresh" = "stored",
): Promise<ReportResult> {
  "use cache";
  cacheTag(`package:${name}`);

  const result = await loadReport(name, await dependencies("interactive"), {
    refresh: mode === "refresh",
  });

  // Don't hold on to a failure or a gap for an hour: let the next visitor retry.
  if (result.status === "unavailable" || needsRefresh(result)) cacheLife("seconds");
  else cacheLife("hours");

  return result;
}

/**
 * A report for a page view. Stored data is free; going upstream costs shared budget, so it
 * is admitted per visitor and only while GitHub has requests to spare. Not cached itself:
 * it reads the request to tell visitors apart.
 */
export async function resolveReport(name: string): Promise<ReportResult> {
  const stored = await getReport(name);
  if (!needsRefresh(stored)) return stored;
  await connection(); // Deciding to refresh is request-time: it reads the clock and the visitor.
  if (await admit("package")) return getReport(name, "refresh");
  await enqueueRefresh([name], QUEUE_PRIORITY.visitor);
  return stored;
}

export async function getRecentChecks(limit = 12) {
  "use cache";
  cacheLife("minutes");
  const store = (await getStores()).reports;
  return store.recent(limit).catch(() => []);
}

/** Alternatives to a package. Curated answers are instant; searched ones are cached for days. */
export async function getSimilar(name: string): Promise<Similar> {
  "use cache";
  const report = await getReport(name);
  const keywords = report.status === "ok" ? (report.report.signals.npm.keywords ?? []) : [];

  try {
    const similar = await findSimilar(name, keywords, searchCandidates);
    cacheLife("days");
    return similar;
  } catch {
    cacheLife("minutes");
    return { label: null, names: [] };
  }
}
