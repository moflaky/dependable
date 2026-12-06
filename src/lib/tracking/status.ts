import type { Verdict } from "@/lib/health/types";
import type { DependencyKind } from "@/lib/repo/manifest";
import type { RepoReportResult } from "@/lib/repo/load-repo-report";
import { behindLatest } from "@/lib/repo/range";
import type { ReportResult } from "@/lib/report/load-report";

/**
 * A dependency worth calling out on the dashboard: flagged by the rules, or asking for a
 * range that can't install the latest major. Healthy, up-to-date ones stay out, to keep
 * the response small.
 */
export interface DependencyNote {
  name: string;
  kind: DependencyKind;
  verdict: Verdict;
  /** The most serious finding's title, when it's flagged. */
  concern: string | null;
  spec?: string;
  latest: string;
  behind: boolean;
}

/** What the dashboard needs about one tracked item: small, and nothing about the visitor. */
export type TrackedStatus =
  | {
      kind: "package";
      id: string;
      status: "ok";
      verdict: Verdict;
      /** The most serious finding, if any. */
      concern: string | null;
      verdicts: Record<string, Verdict>;
    }
  | {
      kind: "repo";
      id: string;
      status: "ok";
      fullName: string;
      sha: string;
      counts: Record<Verdict, number>;
      pending: number;
      verdicts: Record<string, Verdict>;
      notes: DependencyNote[];
      lastChange: { detectedAt: string; added: number; removed: number; updated: number } | null;
      checkedAt: string;
    }
  | {
      kind: "package" | "repo";
      id: string;
      status: "pending" | "not-found" | "unavailable" | "rate-limited" | "invalid";
    };

export function packageStatus(id: string, result: ReportResult): TrackedStatus {
  if (result.status === "invalid-name") return { kind: "package", id, status: "invalid" };
  if (result.status !== "ok") return { kind: "package", id, status: result.status };
  const { health } = result.report;
  const concern =
    health.findings.find((f) => f.tone === "bad") ?? health.findings.find((f) => f.tone === "warn");
  return {
    kind: "package",
    id,
    status: "ok",
    verdict: health.verdict,
    concern: concern?.title ?? null,
    verdicts: { [result.report.name]: health.verdict },
  };
}

export function repoStatus(id: string, result: RepoReportResult): TrackedStatus {
  if (result.status !== "ok") return { kind: "repo", id, status: result.status };
  const { manifest, packages, fetchedAt } = result.report;
  const counts: Record<Verdict, number> = { avoid: 0, caution: 0, healthy: 0 };
  const verdicts: Record<string, Verdict> = {};
  const notes: DependencyNote[] = [];
  let pending = 0;
  for (const pkg of packages) {
    if (pkg.state === "pending") {
      pending += 1;
      continue;
    }
    counts[pkg.verdict] += 1;
    verdicts[pkg.name] = pkg.verdict;
    const behind = pkg.spec ? behindLatest(pkg.spec, pkg.latestVersion) : false;
    if (pkg.verdict !== "healthy" || behind) {
      notes.push({
        name: pkg.name,
        kind: pkg.kind,
        verdict: pkg.verdict,
        concern: pkg.concerns[0]?.title ?? null,
        ...(pkg.spec ? { spec: pkg.spec } : {}),
        latest: pkg.latestVersion,
        behind,
      });
    }
  }
  const change = manifest.lastChange;
  return {
    kind: "repo",
    id,
    status: "ok",
    fullName: manifest.fullName,
    sha: manifest.sha,
    counts,
    pending,
    verdicts,
    notes,
    lastChange: change
      ? {
          detectedAt: change.detectedAt,
          added: change.changes.added.length,
          removed: change.changes.removed.length,
          updated: change.changes.updated.length,
        }
      : null,
    checkedAt: fetchedAt,
  };
}
