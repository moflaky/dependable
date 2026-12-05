import Link from "next/link";
import { formatAge } from "@/lib/format";
import type { Finding, Tone } from "@/lib/health/types";
import { comparePath } from "@/lib/paths";
import type { PackageReport } from "@/lib/report";
import { AdvisoryList } from "./advisory-list";
import { FindingList } from "./finding-list";
import { type Metric, METRICS } from "./metrics";
import { Sparkline } from "./sparkline";
import { type StatProps, StatGrid } from "./stat";
import { VERDICTS } from "./tone";
import { VerdictBadge } from "./verdict-badge";

/** Two rows: adoption and footprint, then activity on the repository. */
const HEADLINE: Metric[] = [
  METRICS.downloads,
  METRICS.lastRelease,
  METRICS.stars,
  METRICS.size,
  METRICS.commits,
  METRICS.issueFlow,
  METRICS.openIssues,
  METRICS.contributors,
];

const byTone = (findings: Finding[], tones: Tone[]) =>
  findings.filter((finding) => tones.includes(finding.tone));

export function ReportView({ report }: { report: PackageReport }) {
  const { signals, health } = report;
  const { npm, github } = signals;
  const now = new Date(report.evaluatedAt);

  const stats: StatProps[] = HEADLINE.map((metric) => ({
    label: metric.label,
    value: metric.value(report),
    hint: metric.hint?.(report),
  }));

  return (
    <article className="flex flex-col gap-10">
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-mono text-2xl font-semibold tracking-tight break-words sm:text-4xl">
            {npm.name}
          </h1>
          <VerdictBadge verdict={health.verdict} />
        </div>
        {npm.description && <p className="max-w-2xl text-lg text-pretty">{npm.description}</p>}
        <p className="max-w-2xl text-muted">{VERDICTS[health.verdict].summary}</p>
        <ExternalLinks report={report} />
      </header>

      {report.stale && (
        <p className="rounded-lg border border-warn/40 bg-warn-soft px-4 py-3 text-sm">
          The sources didn&apos;t respond just now. This report is from{" "}
          {formatAge(report.fetchedAt, now)} and may be out of date.
        </p>
      )}

      <StatGrid stats={stats} />

      {signals.downloads.length > 1 && (
        <figure className="flex flex-col gap-2">
          <Sparkline values={signals.downloads} label={`Weekly downloads of ${npm.name}`} />
          <figcaption className="text-xs text-muted">
            Weekly downloads over the last year
          </figcaption>
        </figure>
      )}

      <div className="flex flex-col gap-8">
        <FindingList title="Concerns" findings={byTone(health.findings, ["bad", "warn"])} />
        <AdvisoryList advisories={signals.advisories} version={npm.latestVersion} />
        <FindingList title="In its favour" findings={byTone(health.findings, ["good"])} />
        <FindingList title="Worth knowing" findings={byTone(health.findings, ["neutral"])} />
      </div>

      <footer className="flex flex-col gap-1 border-t border-line pt-5 text-sm text-muted">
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

function ExternalLinks({ report }: { report: PackageReport }) {
  const { npm, github } = report.signals;
  const links = [
    { label: "npm", href: `https://www.npmjs.com/package/${npm.name}` },
    github && { label: "GitHub", href: github.url },
    npm.homepage &&
      !npm.homepage.includes("github.com") && { label: "Homepage", href: npm.homepage },
  ].filter((link): link is { label: string; href: string } => Boolean(link));

  return (
    <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
      {links.map((link) => (
        <a key={link.label} href={link.href} className="text-accent hover:underline">
          {link.label} ↗
        </a>
      ))}
      <Link href={comparePath([npm.name])} className="text-accent hover:underline">
        Compare with another package →
      </Link>
    </nav>
  );
}
