import type { RepoStore } from "@/lib/db/repo-store";
import type { ReportStore } from "@/lib/db/store";
import type { GitHubRepoRef } from "@/lib/github/repo-url";
import { evaluate } from "@/lib/health/evaluate";
import { lastWeek } from "@/lib/health/rules";
import type { Finding, Verdict } from "@/lib/health/types";
import { normalizePackageName } from "@/lib/npm/package-name";
import { FRESH_FOR_MS } from "@/lib/report/load-report";
import type { HeadCheck, RepoManifest } from "./fetch-manifest";
import { diffDependencies, hasChanges, type DependencyKind } from "./manifest";

/**
 * How long a stored dependency list is trusted without asking GitHub. Asking is nearly free
 * (a conditional request that answers 304), so this mostly saves the round trip.
 */
export const MANIFEST_FRESH_FOR_MS = 15 * 60 * 1000;

export type RepoPackage =
  | { name: string; kind: DependencyKind; spec?: string; state: "pending" }
  | {
      name: string;
      kind: DependencyKind;
      /** The range the repository asks for, as in `RepoDependency`. */
      spec?: string;
      state: "ready";
      latestVersion: string;
      verdict: Verdict;
      /** Bad findings first, then warnings. */
      concerns: Finding[];
      weeklyDownloads: number;
    };

export interface RepoReport {
  manifest: RepoManifest;
  fetchedAt: string;
  evaluatedAt: string;
  /** Needs-attention first (Think twice, then Use with care), then healthy, then pending. */
  packages: RepoPackage[];
}

export type RepoReportResult =
  | { status: "ok"; report: RepoReport }
  | { status: "not-found" }
  | { status: "rate-limited" }
  | { status: "unavailable" };

export interface RepoReportDependencies {
  repos: RepoStore;
  reports: ReportStore;
  fetchManifest: (ref: GitHubRepoRef) => Promise<RepoManifest | null>;
  /** Whether the repository has moved since a stored read. */
  checkHead: (manifest: RepoManifest) => Promise<HeadCheck>;
  /** Whether this visitor may read a repository from GitHub right now. */
  admit: () => Promise<boolean>;
  /** Queues packages for a background refresh. */
  enqueue: (names: string[]) => Promise<void>;
  now: () => Date;
}

const VERDICT_ORDER: Record<Verdict, number> = { avoid: 0, caution: 1, healthy: 2 };
const TONE_ORDER = { bad: 0, warn: 1 } as const;

function sortKey(pkg: RepoPackage): number {
  return pkg.state === "pending" ? 3 : VERDICT_ORDER[pkg.verdict];
}

async function readManifest(
  ref: GitHubRepoRef,
  deps: RepoReportDependencies,
  now: Date,
): Promise<{ manifest: RepoManifest; fetchedAt: string } | RepoReportResult> {
  const key = `${ref.owner}/${ref.repo}`.toLowerCase();
  const stored = await deps.repos.find(key).catch(() => null);
  if (stored && now.getTime() - new Date(stored.fetchedAt).getTime() < MANIFEST_FRESH_FOR_MS) {
    return stored;
  }

  // Unchanged since the last read? Then the stored list is still exactly right.
  if (stored) {
    const head = await deps.checkHead(stored.manifest).catch(() => null);
    if (head?.status === "unchanged") {
      const etag = head.etag ?? stored.manifest.etag ?? null;
      const entry = { key, manifest: { ...stored.manifest, etag }, fetchedAt: now.toISOString() };
      await deps.repos.save(entry).catch(() => {});
      return entry;
    }
  }

  if (!(await deps.admit())) return stored ?? { status: "rate-limited" };

  try {
    const fetched = await deps.fetchManifest(ref);
    if (!fetched) return { status: "not-found" };
    const manifest = { ...fetched, lastChange: lastChange(stored?.manifest, fetched, now) };
    const entry = { key, manifest, fetchedAt: now.toISOString() };
    await deps.repos.save(entry).catch(() => {});
    return entry;
  } catch (error) {
    console.error(`[dependable] couldn't read ${key}`, error);
    return stored ?? { status: "unavailable" };
  }
}

/** The newest dependency change, carried forward until another one replaces it. */
function lastChange(
  before: RepoManifest | undefined,
  after: RepoManifest,
  now: Date,
): RepoManifest["lastChange"] {
  if (!before || before.sha === after.sha) return before?.lastChange;
  const changes = diffDependencies(before.dependencies, after.dependencies);
  if (!hasChanges(changes)) return before.lastChange;
  return { fromSha: before.sha, toSha: after.sha, detectedAt: now.toISOString(), changes };
}

/**
 * One report on every dependency of a repository, built from cached package reports.
 * Nothing here fetches a package: anything missing or out of date is queued and shows as
 * pending, so a 150-dependency repository costs the same to view as a 5-dependency one.
 */
export async function loadRepoReport(
  ref: GitHubRepoRef,
  deps: RepoReportDependencies,
): Promise<RepoReportResult> {
  const now = deps.now();
  const read = await readManifest(ref, deps, now);
  if ("status" in read) return read;
  const { manifest, fetchedAt } = read;

  const names = manifest.dependencies.map((d) => normalizePackageName(d.name));
  const stored = await deps.reports.findMany(names).catch(() => []);
  const byName = new Map(stored.map((entry) => [entry.name, entry]));

  const due: string[] = [];
  const packages: RepoPackage[] = manifest.dependencies.map(({ name, kind, spec }) => {
    const entry = byName.get(normalizePackageName(name));
    if (!entry) {
      due.push(name);
      return { name, kind, spec, state: "pending" };
    }
    if (now.getTime() - new Date(entry.fetchedAt).getTime() >= FRESH_FOR_MS) due.push(name);

    const health = evaluate(entry.signals, now);
    const concerns = health.findings
      .filter((f): f is Finding & { tone: "bad" | "warn" } => f.tone === "bad" || f.tone === "warn")
      .sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone]);
    return {
      name,
      kind,
      spec,
      state: "ready",
      latestVersion: entry.signals.npm.latestVersion,
      verdict: health.verdict,
      concerns,
      weeklyDownloads: lastWeek(entry.signals.downloads),
    };
  });

  if (due.length > 0) await deps.enqueue(due).catch(() => {});

  packages.sort((a, b) => sortKey(a) - sortKey(b) || a.name.localeCompare(b.name));
  return {
    status: "ok",
    report: { manifest, fetchedAt, evaluatedAt: now.toISOString(), packages },
  };
}
