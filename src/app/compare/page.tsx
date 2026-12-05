import type { Metadata } from "next";
import { Suspense } from "react";
import { AutoRefresh } from "@/components/auto-refresh";
import { ComparisonTable } from "@/components/compare/comparison-table";
import { Suggestions } from "@/components/compare/suggestions";
import { Container } from "@/components/container";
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
  const results = await Promise.all(names.map((name) => resolveReport(name)));
  const reports = results.flatMap((r) => (r.status === "ok" ? [r.report] : []));
  const pending = names.filter((_, i) => results[i].status === "pending");
  const missing = names.filter((_, i) => !["ok", "pending"].includes(results[i].status));
  const canAdd = names.length < MAX_PACKAGES;

  return (
    <div className="flex flex-col gap-8">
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
          <div className="max-w-md">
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
