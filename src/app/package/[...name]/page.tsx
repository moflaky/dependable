import type { Metadata } from "next";
import { Suspense } from "react";
import { AutoRefresh } from "@/components/auto-refresh";
import { Container } from "@/components/container";
import { Message } from "@/components/message";
import { ReportSkeleton } from "@/components/report/report-skeleton";
import { ReportView } from "@/components/report/report-view";
import { SearchBox } from "@/components/search/search-box";
import { normalizePackageName } from "@/lib/npm/package-name";
import { resolveReport } from "@/lib/report";

type Props = PageProps<"/package/[...name]">;

/** `/package/@scope/name` arrives as ["@scope", "name"], possibly percent-encoded. */
async function packageName(params: Props["params"]) {
  const { name } = await params;
  return normalizePackageName(decodeURIComponent(name.join("/")));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const name = await packageName(params);
  return {
    title: name,
    description: `Is ${name} safe to depend on? Maintenance, security, and adoption at a glance.`,
  };
}

export default function PackagePage({ params }: Props) {
  return (
    <Container className="py-10 sm:py-14">
      <Suspense fallback={<ReportSkeleton />}>
        <Report params={params} />
      </Suspense>
    </Container>
  );
}

async function Report({ params }: { params: Props["params"] }) {
  const name = await packageName(params);
  const result = await resolveReport(name);

  switch (result.status) {
    case "ok":
      return (
        <>
          <ReportView report={result.report} />
          {result.report.stale === "pending" && <AutoRefresh pump seconds={10} />}
        </>
      );
    case "pending":
      return (
        <Message title={`Checking ${name}…`}>
          <p>
            Lots of packages are being checked right now, so {name} is in the queue. This page
            updates on its own when the report is ready, usually within a minute.
          </p>
          <AutoRefresh pump seconds={2} />
        </Message>
      );
    case "not-found":
      return (
        <Message title={`No package called “${name}”`}>
          <p>npm has no package by that name. Check the spelling, or search for it:</p>
          <SearchBox size="md" />
        </Message>
      );
    case "invalid-name":
      return (
        <Message title="That isn't a valid package name">
          <p>npm package names are lowercase, like zod or @tanstack/react-query.</p>
          <SearchBox size="md" />
        </Message>
      );
    case "unavailable":
      return (
        <Message title="Couldn't reach the sources">
          <p>
            npm, GitHub, or OSV didn&apos;t answer in time, and there&apos;s no earlier report for{" "}
            {name} to fall back on. Try again in a minute.
          </p>
        </Message>
      );
  }
}
