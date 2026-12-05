import { definitelyTypedName } from "@/lib/npm/package-name";
import { daysBetween, formatAge, formatCompact, formatPercent } from "@/lib/format";
import type { Category, Finding, Rule, Signals, Tone } from "./types";

/**
 * Each rule answers one question about a package and stays independent of the others.
 * To add a signal, write a rule and append it to `RULES`. Nothing else changes.
 */

const make =
  (id: string, category: Category) =>
  (tone: Tone, title: string, detail: string): Finding => ({ id, category, tone, title, detail });

// ── Thresholds ───────────────────────────────────────────────────────────────

const FRESH_RELEASE_DAYS = 180;
const STALE_RELEASE_DAYS = 730;
const ACTIVE_PUSH_DAYS = 90;
const STALE_PUSH_DAYS = 365;
const WIDELY_USED_WEEKLY = 50_000;
const TREND_WINDOW_WEEKS = 12;
const TREND_THRESHOLD = 0.3;
const HEAVY_DEPENDENCIES = 20;
const MIN_ISSUES_FOR_FLOW = 5;

const PERMISSIVE =
  /^(MIT|ISC|0BSD|BSD-[23]-Clause|Apache-2\.0|Unlicense|BlueOak-1\.0\.0|CC0-1\.0)$/i;
const COPYLEFT = /GPL|EUPL|MPL|SSPL/i;

// ── Shared derivations ───────────────────────────────────────────────────────

export const lastWeek = (downloads: number[]) => downloads.at(-1) ?? 0;

/**
 * Some packages are done: small, depended on by everyone, nothing left to fix.
 * Old dates on those are a sign of stability, not abandonment.
 */
export function looksFinished({ npm, advisories, github, downloads }: Signals): boolean {
  return (
    lastWeek(downloads) >= WIDELY_USED_WEEKLY &&
    advisories.length === 0 &&
    !npm.deprecated &&
    !github?.archived &&
    npm.dependencyCount <= 3
  );
}

const sum = (values: number[]) => values.reduce((total, n) => total + n, 0);

/** Relative change between the latest window of weeks and the one before it. */
export function downloadTrend(downloads: number[]): number | null {
  if (downloads.length < TREND_WINDOW_WEEKS * 2) return null;
  const recent = sum(downloads.slice(-TREND_WINDOW_WEEKS));
  const prior = sum(downloads.slice(-TREND_WINDOW_WEEKS * 2, -TREND_WINDOW_WEEKS));
  return prior === 0 ? null : (recent - prior) / prior;
}

// ── Rules ────────────────────────────────────────────────────────────────────

export const deprecation: Rule = ({ signals: { npm } }) => {
  if (!npm.deprecated) return null;
  return make("deprecated", "maintenance")("bad", "Deprecated by its author", npm.deprecated);
};

export const archived: Rule = ({ signals: { github } }) => {
  if (!github?.archived) return null;
  return make("archived", "maintenance")(
    "bad",
    "Repository is archived",
    `${github.fullName} is read-only. No more fixes will land.`,
  );
};

export const advisories: Rule = ({ signals: { npm, advisories } }) => {
  const finding = make("advisories", "security");
  if (advisories.length === 0) {
    return finding(
      "good",
      "No known vulnerabilities",
      `Nothing reported against v${npm.latestVersion}.`,
    );
  }
  const severe = advisories.filter((a) => a.severity === "critical" || a.severity === "high");
  const count = `${advisories.length} known ${advisories.length === 1 ? "vulnerability" : "vulnerabilities"}`;
  return finding(
    severe.length > 0 ? "bad" : "warn",
    count,
    `In the latest version, v${npm.latestVersion}. Worst: ${advisories[0].severity}, “${advisories[0].summary}”.`,
  );
};

export const releaseRecency: Rule = ({ signals, now }) => {
  const { latestPublishedAt, latestVersion } = signals.npm;
  const days = daysBetween(latestPublishedAt, now);
  const finding = make("release-recency", "maintenance");
  const detail = `v${latestVersion} was published ${formatAge(latestPublishedAt, now)}.`;

  if (days <= FRESH_RELEASE_DAYS) return finding("good", "Recently released", detail);
  if (days <= STALE_RELEASE_DAYS) return finding("neutral", "No release this year", detail);
  if (looksFinished(signals)) {
    return finding(
      "neutral",
      "Quiet, but likely finished",
      `${detail} It is widely used, has no known issues, and is dependency-light, which usually means stable rather than abandoned.`,
    );
  }
  return finding("warn", "No release in over two years", detail);
};

export const repoActivity: Rule = ({ signals, now }) => {
  const { github } = signals;
  if (!github || github.archived) return null;
  const days = daysBetween(github.pushedAt, now);
  const finding = make("repo-activity", "maintenance");
  const commits =
    github.commitsLastYear === null
      ? ""
      : ` ${formatCompact(github.commitsLastYear)} commits in the last year.`;
  const detail = `Last push ${formatAge(github.pushedAt, now)}.${commits}`;

  if (days <= ACTIVE_PUSH_DAYS) return finding("good", "Actively developed", detail);
  if (days <= STALE_PUSH_DAYS || looksFinished(signals)) {
    return finding("neutral", "Slow development", detail);
  }
  return finding("warn", "No commits in over a year", detail);
};

export const issueFlow: Rule = ({ signals: { github } }) => {
  const opened = github?.issuesOpened90d;
  const closed = github?.issuesClosed90d;
  if (opened == null || closed == null || opened < MIN_ISSUES_FOR_FLOW) return null;

  const ratio = closed / opened;
  const finding = make("issue-flow", "maintenance");
  const detail = `${opened} issues opened and ${closed} closed in the last 90 days.`;
  if (ratio >= 0.7) return finding("good", "Issues get handled", detail);
  if (ratio >= 0.3) return finding("neutral", "Issue backlog is growing slowly", detail);
  return finding("warn", "Issues are piling up", detail);
};

export const busFactor: Rule = ({ signals: { github } }) => {
  const share = github?.topAuthorShare;
  const authors = github?.recentAuthors;
  if (share == null || authors == null) return null;

  const finding = make("bus-factor", "maintenance");
  if (share >= 0.8) {
    return finding(
      "warn",
      "Depends on one person",
      `One author wrote ${formatPercent(share)} of recent commits.`,
    );
  }
  if (authors >= 5 && share < 0.5) {
    return finding(
      "good",
      "Shared maintenance",
      `${authors} people contributed recently. No one wrote more than half.`,
    );
  }
  return finding(
    "neutral",
    "Small team",
    `${authors} recent contributors, the top one wrote ${formatPercent(share)}.`,
  );
};

export const adoption: Rule = ({ signals }) => {
  const weekly = lastWeek(signals.downloads);
  const trend = downloadTrend(signals.downloads);
  const finding = make("adoption", "adoption");
  const volume = `${formatCompact(weekly)} downloads last week.`;

  if (trend !== null && trend <= -TREND_THRESHOLD) {
    return finding(
      "warn",
      "Usage is falling",
      `${volume} Down ${formatPercent(-trend)} over the last 12 weeks.`,
    );
  }
  if (trend !== null && trend >= TREND_THRESHOLD) {
    return finding(
      "good",
      "Usage is growing",
      `${volume} Up ${formatPercent(trend)} over the last 12 weeks.`,
    );
  }
  if (weekly >= WIDELY_USED_WEEKLY) return finding("good", "Widely used", volume);
  return finding("neutral", weekly < 1_000 ? "Little usage" : "Modest usage", volume);
};

export const typescript: Rule = ({ signals: { npm, definitelyTyped } }) => {
  const finding = make("typescript", "compatibility");
  if (npm.bundlesTypes)
    return finding("good", "Ships TypeScript types", "Types are included in the package.");
  if (definitelyTyped) {
    return finding(
      "neutral",
      "Types from DefinitelyTyped",
      `Install ${definitelyTypedName(npm.name)} separately.`,
    );
  }
  return finding("neutral", "No TypeScript types", "Neither bundled nor on DefinitelyTyped.");
};

export const license: Rule = ({ signals: { npm } }) => {
  const finding = make("license", "compatibility");
  if (!npm.license) {
    return finding("bad", "No license", "Without a license you have no legal right to use it.");
  }
  if (PERMISSIVE.test(npm.license))
    return finding("good", `${npm.license} license`, "Permissive. Safe for commercial use.");
  if (COPYLEFT.test(npm.license)) {
    return finding(
      "warn",
      `${npm.license} license`,
      "Copyleft. Check its terms before shipping it in closed-source software.",
    );
  }
  return finding(
    "neutral",
    `${npm.license} license`,
    "Not a common permissive license. Read it before use.",
  );
};

export const dependencies: Rule = ({ signals: { npm } }) => {
  const finding = make("dependencies", "compatibility");
  if (npm.dependencyCount === 0)
    return finding("good", "No dependencies", "Nothing else gets installed with it.");
  if (npm.dependencyCount > HEAVY_DEPENDENCIES) {
    return finding(
      "warn",
      "Heavy dependency tree",
      `Pulls in ${npm.dependencyCount} direct dependencies.`,
    );
  }
  return null;
};

export const provenance: Rule = ({ signals: { npm } }) => {
  if (!npm.hasProvenance) return null;
  return make("provenance", "security")(
    "good",
    "Published with provenance",
    "npm can verify this release was built from its public source.",
  );
};

export const RULES: readonly Rule[] = [
  deprecation,
  archived,
  advisories,
  releaseRecency,
  repoActivity,
  issueFlow,
  busFactor,
  adoption,
  license,
  typescript,
  dependencies,
  provenance,
];
