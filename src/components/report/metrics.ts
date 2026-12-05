import { formatAge, formatBytes, formatCompact, formatNumber, formatPercent } from "@/lib/format";
import { lastWeek } from "@/lib/health/rules";
import type { PackageReport } from "@/lib/report";

/**
 * Headline numbers about a package, defined once. The report page shows them
 * as a stat grid; the compare page shows them as table rows.
 */
export interface Metric {
  label: string;
  value: (report: PackageReport) => string;
  hint?: (report: PackageReport) => string | undefined;
  /** Words rather than a figure: rendered in the body font, not monospace. */
  prose?: boolean;
}

const now = (report: PackageReport) => new Date(report.evaluatedAt);
const dash = "—";

/** GitHub-only signals are null without a token; show a dash rather than a misleading zero. */
const orDash = (value: number | null | undefined, format: (n: number) => string) =>
  value == null ? dash : format(value);

export const METRICS = {
  downloads: {
    label: "Weekly downloads",
    value: (r) => formatCompact(lastWeek(r.signals.downloads)),
  },
  lastRelease: {
    label: "Last release",
    value: (r) => formatAge(r.signals.npm.latestPublishedAt, now(r)),
    hint: (r) => `v${r.signals.npm.latestVersion}`,
  },
  stars: {
    label: "GitHub stars",
    value: (r) => (r.signals.github ? formatCompact(r.signals.github.stars) : dash),
  },
  openIssues: {
    label: "Open issues",
    value: (r) => (r.signals.github ? formatNumber(r.signals.github.openIssues) : dash),
    hint: (r) =>
      r.signals.github && r.signals.github.issuesOpened90d === null
        ? "incl. pull requests"
        : undefined,
  },
  commits: {
    label: "Commits",
    value: (r) => orDash(r.signals.github?.commitsLastYear, formatNumber),
    hint: () => "past year",
  },
  issueFlow: {
    label: "Issues closed",
    value: (r) => {
      const github = r.signals.github;
      if (github?.issuesOpened90d == null || github.issuesClosed90d == null) return dash;
      return `${formatNumber(github.issuesClosed90d)} / ${formatNumber(github.issuesOpened90d)}`;
    },
    hint: () => "closed / opened, 90 days",
  },
  contributors: {
    label: "Contributors",
    value: (r) => orDash(r.signals.github?.recentAuthors, formatNumber),
    hint: (r) => {
      const share = r.signals.github?.topAuthorShare;
      return share == null ? "recent commits" : `top one wrote ${formatPercent(share)}`;
    },
  },
  size: {
    label: "Unpacked size",
    value: (r) => (r.signals.npm.unpackedSize ? formatBytes(r.signals.npm.unpackedSize) : dash),
    hint: (r) => {
      const count = r.signals.npm.dependencyCount;
      return `${count} ${count === 1 ? "dependency" : "dependencies"}`;
    },
  },
  dependencies: {
    label: "Dependencies",
    value: (r) => formatNumber(r.signals.npm.dependencyCount),
  },
  license: {
    label: "License",
    value: (r) => r.signals.npm.license ?? "None",
  },
  types: {
    label: "TypeScript",
    value: (r) =>
      r.signals.npm.bundlesTypes ? "Bundled" : r.signals.definitelyTyped ? "@types" : "None",
  },
  vulnerabilities: {
    label: "Known vulnerabilities",
    value: (r) => formatNumber(r.signals.advisories.length),
  },
  topConcern: {
    label: "Main concern",
    prose: true,
    value: (r) => {
      const concerns = r.health.findings.filter((f) => f.tone === "bad" || f.tone === "warn");
      return concerns[0]?.title ?? "None";
    },
    hint: (r) => {
      const count = r.health.findings.filter((f) => f.tone === "bad" || f.tone === "warn").length;
      return count > 1 ? `+${count - 1} more` : undefined;
    },
  },
  versions: {
    label: "Versions published",
    value: (r) => formatNumber(r.signals.npm.versionCount),
  },
  firstPublished: {
    label: "First published",
    value: (r) => formatAge(r.signals.npm.createdAt, now(r)),
  },
  maintainers: {
    label: "npm maintainers",
    value: (r) => formatNumber(r.signals.npm.maintainerCount),
  },
  provenance: {
    label: "Provenance",
    value: (r) => (r.signals.npm.hasProvenance ? "Verified" : "None"),
  },
} satisfies Record<string, Metric>;

/** Turns metrics into the props a StatGrid renders, evaluated against one report. */
export const toStats = (metrics: Metric[], report: PackageReport) =>
  metrics.map((metric) => ({
    label: metric.label,
    value: metric.value(report),
    hint: metric.hint?.(report),
  }));
