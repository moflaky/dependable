import "server-only";
import { getStores } from "@/lib/db";
import { QUEUE_PRIORITY } from "@/lib/db/queue-store";
import type { GitHubRepoRef } from "@/lib/github/repo-url";
import { admit, recordRateLimit } from "@/lib/guard";
import { enqueueRefresh } from "@/lib/queue";
import { fetchRepoManifest } from "./fetch-manifest";
import { loadRepoReport, type RepoReportResult } from "./load-repo-report";

export type { RepoPackage, RepoReport, RepoReportResult } from "./load-repo-report";

/**
 * A repository report for a page view. Not cached: it changes as queued packages finish,
 * and reading the repository from GitHub is admitted per visitor.
 */
export async function resolveRepoReport(ref: GitHubRepoRef): Promise<RepoReportResult> {
  const { repos, reports } = await getStores();
  return loadRepoReport(ref, {
    repos,
    reports,
    fetchManifest: (repo) =>
      fetchRepoManifest(repo, { token: process.env.GITHUB_TOKEN, onRateLimit: recordRateLimit }),
    admit: () => admit("repo"),
    enqueue: (names) => enqueueRefresh(names, QUEUE_PRIORITY.repository),
    now: () => new Date(),
  });
}
