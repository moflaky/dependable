import type { Verdict } from "@/lib/health/types";
import type { RepoReportResult } from "@/lib/repo/load-repo-report";
import type { ReportResult } from "@/lib/report/load-report";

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
  let pending = 0;
  for (const pkg of packages) {
    if (pkg.state === "pending") pending += 1;
    else {
      counts[pkg.verdict] += 1;
      verdicts[pkg.name] = pkg.verdict;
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
