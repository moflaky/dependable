import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getStores } from "@/lib/db";
import { searchCandidates } from "@/lib/npm/search";
import { findSimilar, type Similar } from "@/lib/similar/find-similar";
import { collectSignals } from "./collect";
import { loadReport, type ReportResult } from "./load-report";

export type { Similar } from "@/lib/similar/find-similar";
export type { PackageReport, ReportResult } from "./load-report";

/**
 * The cache stack, outermost first:
 *   1. Netlify's CDN and Next's `use cache` (this function), per package, for an hour.
 *   2. Postgres, which survives deploys and cold starts, fresh for six hours.
 *   3. The npm, GitHub, and OSV APIs, only when both of the above miss.
 */
export async function getReport(name: string): Promise<ReportResult> {
  "use cache";
  cacheTag(`package:${name}`);

  const result = await loadReport(name, {
    store: (await getStores()).reports,
    collect: (pkg) =>
      collectSignals(pkg, { githubToken: process.env.GITHUB_TOKEN, now: new Date() }),
    now: () => new Date(),
  });

  // Don't hold on to a failure for an hour: let the next visitor retry.
  if (result.status === "unavailable") cacheLife("seconds");
  else cacheLife("hours");

  return result;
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
