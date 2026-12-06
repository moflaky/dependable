import type { Metadata } from "next";
import { Suspense } from "react";
import { AutoRefresh } from "@/components/auto-refresh";
import { ComparisonTable } from "@/components/compare/comparison-table";
import { Suggestions } from "@/components/compare/suggestions";
import { Container } from "@/components/container";
import { PageHeader } from "@/components/page-header";
import { SearchBox } from "@/components/search/search-box";
import { normalizePackageName } from "@/lib/npm/package-name";
import { resolveReport } from "@/lib/report";

export const metadata: Metadata = {
  title: "Compare packages",
  description: "Put npm packages side by side: maintenance, security, adoption, and fit.",
};

const MAX_PACKAGES = 4;

type Props = PageProps<"/compare">;

export default function ComparePage({ searchParams }: Props) {
  return (
    <Container className="flex flex-col gap-10 py-10 sm:py-14">
      <PageHeader kicker="Side by side" title="Compare packages">
        <p>Choosing between alternatives? Put up to {MAX_PACKAGES} next to each other.</p>
      </PageHeader>
      <Suspense fallback={<div className="h-64 rounded-xs bg-sunken" aria-busy="true" />}>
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
  const results = await Promise.all(names.map((name) => resolveReport(name)));
  const reports = results.flatMap((r) => (r.status === "ok" ? [r.report] : []));
  const pending = names.filter((_, i) => results[i].status === "pending");
  const missing = names.filter((_, i) => !["ok", "pending"].includes(results[i].status));
  const canAdd = names.length < MAX_PACKAGES;

  return (
    <div className="numbered flex flex-col gap-10">
      {reports.length > 0 && <ComparisonTable reports={reports} names={names} />}

      {pending.length > 0 && (
        <p className="text-sm text-muted">
          Still checking {pending.join(", ")}. They&apos;ll appear here in a moment.
          <AutoRefresh pump seconds={2} />
        </p>
      )}

      {missing.length > 0 && (
        <p className="text-sm text-muted">
          Couldn&apos;t load {missing.join(", ")}. Check the name or try again shortly.
        </p>
      )}

      {canAdd && (
        <div className="flex flex-col gap-6">
          <Suspense>
            <Suggestions names={names} max={MAX_PACKAGES} />
          </Suspense>
          <div className="max-w-md sm:pl-[5rem]">
            <SearchBox
              size="md"
              compareWith={names}
              placeholder={names.length === 0 ? "Search for a package" : "Or search for another"}
            />
          </div>
        </div>
      )}
    </div>
  );
}
