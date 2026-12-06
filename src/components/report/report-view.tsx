import { Suspense } from "react";
import { Disclosure } from "@/components/disclosure";
import { MigrationGuides } from "@/components/migration-guides";
import { Section } from "@/components/section";
import { TrackButton } from "@/components/tracking/track-button";
import { formatAge, formatCompact } from "@/lib/format";
import type { Finding, Tone } from "@/lib/health/types";
import type { PackageReport } from "@/lib/report";
import { guidesFor } from "@/lib/similar/guides";
import { AdvisoryList } from "./advisory-list";
import { Alternatives, CompareButton, CompareButtonFallback } from "./alternatives";
import { FindingList } from "./finding-list";
import { type Metric, METRICS, toStats } from "./metrics";
import { Sparkline } from "./sparkline";
import { StatGrid } from "./stat";
import { VERDICTS } from "./tone";
import { VerdictStamp } from "./verdict-badge";

/**
 * Ordered by what someone deciding whether to install needs, in turn:
 *   1. the answer and the one action (compare),
 *   2. anything wrong with it,
 *   3. four numbers that sum up health, and the usage trend,
 *   4. alternatives,
 *   5. everything else, collapsed.
 */
const KEY_STATS: Metric[] = [METRICS.downloads, METRICS.lastRelease, METRICS.commits, METRICS.size];

const REPOSITORY_STATS: Metric[] = [
  METRICS.stars,
  METRICS.issueFlow,
  METRICS.openIssues,
  METRICS.contributors,
];

const PACKAGE_STATS: Metric[] = [
  METRICS.license,
  METRICS.types,
  METRICS.dependencies,
  METRICS.versions,
  METRICS.firstPublished,
  METRICS.maintainers,
  METRICS.provenance,
  METRICS.vulnerabilities,
];

const byTone = (findings: Finding[], tones: Tone[]) =>
  findings.filter((finding) => tones.includes(finding.tone));

export function ReportView({ report }: { report: PackageReport }) {
  const { signals, health } = report;
  const { npm, github } = signals;
  const now = new Date(report.evaluatedAt);
  const concerns = byTone(health.findings, ["bad", "warn"]);
  const strengths = byTone(health.findings, ["good"]);
  const notes = byTone(health.findings, ["neutral"]);

  return (
    <article className="numbered flex flex-col gap-12">
      <div className="flex flex-col gap-6">
        <header className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
          <div className="flex min-w-0 flex-col gap-3">
            <p className="eyebrow">
              Package report <span className="text-line-strong">/</span>{" "}
              <span className="font-mono tracking-normal normal-case">v{npm.latestVersion}</span>
            </p>
            <h1 className="font-mono text-[2rem] leading-[1.05] font-medium tracking-[-0.035em] break-words sm:text-[2.75rem]">
              {npm.name}
            </h1>
            {npm.description && (
              <p className="max-w-2xl font-serif text-xl leading-snug text-pretty">
                {npm.description}
              </p>
            )}
          </div>
          <div className="flex flex-col gap-2.5 sm:items-end">
            <VerdictStamp verdict={health.verdict} />
            <p className="max-w-[17rem] text-sm text-pretty text-muted sm:text-right">
              {VERDICTS[health.verdict].summary}
            </p>
          </div>
        </header>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-3 border-y border-line py-3">
          <Suspense fallback={<CompareButtonFallback name={npm.name} />}>
            <CompareButton name={npm.name} />
          </Suspense>
          <TrackButton
            kind="package"
            id={npm.name}
            current={{ verdicts: { [npm.name]: health.verdict } }}
          />
          <ExternalLinks report={report} />
        </div>

        {report.stale && (
          <p className="rounded-xs border border-warn/50 bg-warn-soft px-4 py-3 text-sm">
            {report.stale === "pending"
              ? "A fresh check is queued. Until it finishes, this report is from "
              : "The sources didn't respond just now. This report is from "}
            {formatAge(report.fetchedAt, now)} and may be out of date.
          </p>
        )}
      </div>

      {concerns.length > 0 && (
        <Section title="Concerns">
          <FindingList findings={concerns} />
        </Section>
      )}

      {signals.advisories.length > 0 && (
        <Section title={`Known vulnerabilities in v${npm.latestVersion}`}>
          <AdvisoryList advisories={signals.advisories} />
        </Section>
      )}

      <Section title="At a glance">
        <StatGrid stats={toStats(KEY_STATS, report)} />
        {signals.downloads.length > 1 && (
          <figure className="flex flex-col gap-2 pt-2">
            <Sparkline values={signals.downloads} label={`Weekly downloads of ${npm.name}`} />
            <figcaption className="flex justify-between text-xs text-muted">
              <span>Weekly downloads, last 12 months</span>
              <span className="figure text-sm text-ink">
                {formatCompact(signals.downloads.at(-1) ?? 0)}/wk
              </span>
            </figcaption>
          </figure>
        )}
      </Section>

      <Suspense>
        <Alternatives name={npm.name} />
      </Suspense>

      {guidesFor(npm.name).length > 0 && (
        <Section title="Switching away">
          <MigrationGuides guides={guidesFor(npm.name)} />
        </Section>
      )}

      <Section title="The full record">
        <div>
          {strengths.length > 0 && (
            <Disclosure title="In its favour" meta={plural(strengths.length, "strength")}>
              <FindingList findings={strengths} framed={false} />
            </Disclosure>
          )}
          {notes.length > 0 && (
            <Disclosure title="Worth knowing" meta={plural(notes.length, "note")}>
              <FindingList findings={notes} framed={false} />
            </Disclosure>
          )}
          <Disclosure
            title="Repository activity"
            meta={github ? `${formatCompact(github.stars)} stars` : "No GitHub repository"}
          >
            <div className="pt-2">
              <StatGrid stats={toStats(REPOSITORY_STATS, report)} />
            </div>
          </Disclosure>
          <Disclosure title="Package details" meta={npm.license ?? "No license"}>
            <div className="pt-2">
              <StatGrid stats={toStats(PACKAGE_STATS, report)} />
            </div>
          </Disclosure>
        </div>
      </Section>

      <footer className="flex flex-col gap-1 border-t-[3px] border-double border-line-strong pt-4 text-xs text-muted">
        <p>
          Checked {formatAge(report.fetchedAt, now)} against npm, GitHub, and OSV. Reports refresh
          every few hours.
        </p>
        {github && github.commitsLastYear === null && (
          <p>Commit, issue, and contributor history weren&apos;t available for this check.</p>
        )}
      </footer>
    </article>
  );
}

const plural = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

function ExternalLinks({ report }: { report: PackageReport }) {
  const { npm, github } = report.signals;
  const links = [
    { label: "npm", href: `https://www.npmjs.com/package/${npm.name}` },
    github && { label: "GitHub", href: github.url },
    npm.homepage &&
      !npm.homepage.includes("github.com") && { label: "Homepage", href: npm.homepage },
  ].filter((link): link is { label: string; href: string } => Boolean(link));

  return (
    <nav
      aria-label="External links"
      className="ml-auto flex flex-wrap items-center gap-x-4 text-sm"
    >
      {links.map((link) => (
        <a
          key={link.label}
          href={link.href}
          className="text-muted underline-offset-4 hover:text-ink hover:underline"
        >
          {link.label} ↗
        </a>
      ))}
    </nav>
  );
}
