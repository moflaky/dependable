import "server-only";
import { connection } from "next/server";
import { getStores } from "@/lib/db";
import { QUEUE_PRIORITY } from "@/lib/db/queue-store";
import type { GitHubRepoRef } from "@/lib/github/repo-url";
import { admit, recordRateLimit } from "@/lib/guard";
import { enqueueRefresh } from "@/lib/queue";
import { checkHead, fetchRepoManifest } from "./fetch-manifest";
import { loadRepoReport, type RepoReportResult } from "./load-repo-report";

export type { RepoPackage, RepoReport, RepoReportResult } from "./load-repo-report";

/**
 * A repository report for a page view. Not cached: it changes as queued packages finish,
 * and reading the repository from GitHub is admitted per visitor.
 */
export async function resolveRepoReport(ref: GitHubRepoRef): Promise<RepoReportResult> {
  await connection(); // Request-time only: it reads the clock and the visitor's address.
  const { repos, reports } = await getStores();
  const github = { token: process.env.GITHUB_TOKEN, onRateLimit: recordRateLimit };
  return loadRepoReport(ref, {
    repos,
    reports,
    fetchManifest: (repo) => fetchRepoManifest(repo, github),
    checkHead: (manifest) => checkHead(manifest, github),
    admit: () => admit("repo"),
    enqueue: (names) => enqueueRefresh(names, QUEUE_PRIORITY.repository),
    now: () => new Date(),
  });
}
