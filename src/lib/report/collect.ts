import { fetchGitHubRepo, type GitHubOptions } from "@/lib/github/client";
import { parseGitHubRepo } from "@/lib/github/repo-url";
import type { Signals } from "@/lib/health/types";
import { fetchWeeklyDownloads, type WeeklyDownloads } from "@/lib/npm/downloads";
import { fetchNpmPackage, hasDefinitelyTyped } from "@/lib/npm/registry";
import { fetchAdvisories } from "@/lib/osv/client";

export interface CollectOptions {
  githubToken?: string;
  now: Date;
  githubApi?: GitHubOptions["api"];
  onRateLimit?: GitHubOptions["onRateLimit"];
  /** Where weekly downloads come from; a queue drain passes ones it fetched in bulk. */
  downloads?: (name: string) => Promise<WeeklyDownloads>;
}

/**
 * Gathers every signal for one package. The registry goes first because it tells us
 * the repository and latest version; everything else then runs in parallel.
 *
 * Failures propagate on purpose. A report that silently lacks its vulnerability check
 * would read as "no known vulnerabilities", which is worse than no report.
 */
export async function collectSignals(
  name: string,
  {
    githubToken,
    now,
    githubApi,
    onRateLimit,
    downloads: getDownloads = fetchWeeklyDownloads,
  }: CollectOptions,
): Promise<Signals | null> {
  const npm = await fetchNpmPackage(name);
  if (!npm) return null;

  const repo = parseGitHubRepo(npm.repository);
  const [downloads, github, advisories, definitelyTyped] = await Promise.all([
    getDownloads(name),
    repo ? fetchGitHubRepo(repo, { token: githubToken, now, api: githubApi, onRateLimit }) : null,
    fetchAdvisories(name, npm.latestVersion),
    npm.bundlesTypes ? false : hasDefinitelyTyped(name),
  ]);

  return { npm, downloads, github, advisories, definitelyTyped };
}
