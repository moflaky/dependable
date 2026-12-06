import Link from "next/link";
import { type Metric, METRICS } from "@/components/report/metrics";
import { VerdictBadge } from "@/components/report/verdict-badge";
import { comparePath, packagePath } from "@/lib/paths";
import type { PackageReport } from "@/lib/report";

/** What decides between alternatives, always visible. */
const KEY_ROWS: Metric[] = [
  METRICS.topConcern,
  METRICS.downloads,
  METRICS.lastRelease,
  METRICS.commits,
  METRICS.vulnerabilities,
  METRICS.types,
  METRICS.license,
];

/** Useful to some, folded away for everyone else. */
const DETAIL_ROWS: Metric[] = [
  METRICS.stars,
  METRICS.issueFlow,
  METRICS.openIssues,
  METRICS.contributors,
  METRICS.size,
  METRICS.dependencies,
  METRICS.versions,
  METRICS.firstPublished,
  METRICS.maintainers,
  METRICS.provenance,
];

const LABEL_COLUMN = "w-40 sm:w-48";

interface TableProps {
  reports: PackageReport[];
  /** Every package in the URL, so "Remove" links keep the rest. */
  names: string[];
}

/** Both tables use fixed layout with the same columns, so they line up as one. */
export function ComparisonTable({ reports, names }: TableProps) {
  return (
    <div className="overflow-x-auto border-t border-ink border-b border-b-line">
      <div className="min-w-xl">
        <table className="w-full table-fixed text-sm">
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className={`${LABEL_COLUMN} py-4 pr-4`}>
                <span className="sr-only">Metric</span>
              </th>
              {reports.map((report) => (
                <PackageHeader key={report.name} report={report} names={names} />
              ))}
            </tr>
          </thead>
          <Rows metrics={KEY_ROWS} reports={reports} />
        </table>

        <details className="group border-t border-line">
          <summary className="flex cursor-pointer list-none items-center gap-2 py-3 text-sm text-accent select-none hover:underline [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Show {DETAIL_ROWS.length} more rows</span>
            <span className="hidden group-open:inline">Hide details</span>
          </summary>
          <table className="w-full table-fixed border-t border-line text-sm">
            <Rows metrics={DETAIL_ROWS} reports={reports} />
          </table>
        </details>
      </div>
    </div>
  );
}

function PackageHeader({ report, names }: { report: PackageReport; names: string[] }) {
  return (
    <th scope="col" className="border-l border-line px-4 py-4 text-left align-top">
      <div className="flex flex-col items-start gap-2">
        <Link
          href={packagePath(report.name)}
          className="font-mono text-base font-medium tracking-[-0.02em] break-words hover:underline"
        >
          {report.name}
        </Link>
        <VerdictBadge verdict={report.health.verdict} size="sm" />
        <Link
          href={comparePath(names.filter((n) => n !== report.name))}
          className="text-xs font-normal text-muted underline-offset-4 hover:text-ink hover:underline"
        >
          Remove
        </Link>
      </div>
    </th>
  );
}

function Rows({ metrics, reports }: { metrics: Metric[]; reports: PackageReport[] }) {
  return (
    <tbody className="divide-y divide-line">
      {metrics.map((metric) => (
        <tr key={metric.label}>
          <th
            scope="row"
            className={`${LABEL_COLUMN} eyebrow py-3 pr-4 text-left align-top !leading-5`}
          >
            {metric.label}
          </th>
          {reports.map((report) => {
            const hint = metric.hint?.(report);
            return (
              <td key={report.name} className="border-l border-line px-4 py-3 align-top">
                <span className={metric.prose ? "" : "figure text-base"}>
                  {metric.value(report)}
                </span>
                {hint && <span className="block text-xs text-muted">{hint}</span>}
              </td>
            );
          })}
        </tr>
      ))}
    </tbody>
  );
}
