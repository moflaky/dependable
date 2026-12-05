import "server-only";
import { getStores } from "@/lib/db";
import { githubApiFor, recordRateLimit } from "@/lib/guard";
import type { Priority } from "@/lib/guard/policy";
import { collectSignals, type CollectOptions } from "./collect";
import type { ReportDependencies } from "./load-report";

/** Upstream access at a given priority: which GitHub API to use depends on the budget left. */
export async function dependencies(
  priority: Priority,
  overrides: Pick<CollectOptions, "downloads"> = {},
): Promise<ReportDependencies> {
  return {
    store: (await getStores()).reports,
    collect: async (pkg) =>
      collectSignals(pkg, {
        githubToken: process.env.GITHUB_TOKEN,
        now: new Date(),
        githubApi: (await githubApiFor(priority)) ?? "rest",
        onRateLimit: recordRateLimit,
        ...overrides,
      }),
    now: () => new Date(),
  };
}
