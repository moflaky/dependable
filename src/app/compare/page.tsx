import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Container } from "@/components/container";
import { type Metric, METRICS } from "@/components/report/metrics";
import { VerdictBadge } from "@/components/report/verdict-badge";
import { SearchBox } from "@/components/search/search-box";
import { normalizePackageName } from "@/lib/npm/package-name";
import { comparePath, packagePath } from "@/lib/paths";
import { getReport, type PackageReport } from "@/lib/report";

export const metadata: Metadata = {
  title: "Compare packages",
  description: "Put npm packages side by side: maintenance, security, adoption, and fit.",
};

const MAX_PACKAGES = 4;

const ROWS: Metric[] = [
  METRICS.downloads,
  METRICS.lastRelease,
  METRICS.stars,
  METRICS.commits,
  METRICS.issueFlow,
  METRICS.openIssues,
  METRICS.contributors,
  METRICS.vulnerabilities,
  METRICS.dependencies,
  METRICS.size,
  METRICS.license,
  METRICS.types,
];

type Props = PageProps<"/compare">;

export default function ComparePage({ searchParams }: Props) {
  return (
    <Container className="flex flex-col gap-8 py-10 sm:py-14">
      <header className="flex max-w-2xl flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Compare packages</h1>
        <p className="text-muted">
          Choosing between alternatives? Put up to {MAX_PACKAGES} side by side.
        </p>
      </header>
      <Suspense fallback={<div className="h-64 rounded-xl bg-sunken" aria-busy="true" />}>
        <Comparison searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function selectedNames(searchParams: Props["searchParams"]) {
  const { p } = await searchParams;
  const raw = Array.isArray(p) ? p : p ? [p] : [];
  return [...new Set(raw.map(normalizePackageName).filter(Boolean))].slice(0, MAX_PACKAGES);
}

async function Comparison({ searchParams }: { searchParams: Props["searchParams"] }) {
  const names = await selectedNames(searchParams);
  const results = await Promise.all(names.map((name) => getReport(name)));
  const reports = results.flatMap((r) => (r.status === "ok" ? [r.report] : []));
  const missing = names.filter((_, i) => results[i].status !== "ok");

  return (
    <div className="flex flex-col gap-6">
      {names.length < MAX_PACKAGES && (
        <div className="max-w-md">
          <SearchBox
            size="md"
            compareWith={names}
            placeholder={names.length === 0 ? "Add a package" : "Add another package"}
          />
        </div>
      )}

      {missing.length > 0 && (
        <p className="text-sm text-muted">
          Couldn&apos;t load {missing.join(", ")}. Check the name or try again shortly.
        </p>
      )}

      {reports.length > 0 && <ComparisonTable reports={reports} names={names} />}
    </div>
  );
}

function ComparisonTable({ reports, names }: { reports: PackageReport[]; names: string[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-surface">
      <table className="w-full min-w-xl text-sm">
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className="w-44 px-4 py-4 text-left font-normal text-muted">
              <span className="sr-only">Metric</span>
            </th>
            {reports.map((report) => (
              <th key={report.name} scope="col" className="px-4 py-4 text-left align-top">
                <div className="flex flex-col items-start gap-2">
                  <Link
                    href={packagePath(report.name)}
                    className="font-mono text-base font-semibold break-all hover:underline"
                  >
                    {report.name}
                  </Link>
                  <VerdictBadge verdict={report.health.verdict} size="sm" />
                  <Link
                    href={comparePath(names.filter((n) => n !== report.name))}
                    className="text-xs font-normal text-muted hover:text-ink"
                  >
                    Remove
                  </Link>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {ROWS.map((metric) => (
            <tr key={metric.label}>
              <th scope="row" className="px-4 py-3 text-left font-normal text-muted">
                {metric.label}
              </th>
              {reports.map((report) => (
                <td key={report.name} className="px-4 py-3 font-mono tabular-nums">
                  {metric.value(report)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
