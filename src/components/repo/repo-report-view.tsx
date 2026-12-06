import Link from "next/link";
import { AutoRefresh } from "@/components/auto-refresh";
import { Disclosure } from "@/components/disclosure";
import { TONE_STYLES, VERDICTS } from "@/components/report/tone";
import { Section } from "@/components/section";
import { TrackButton } from "@/components/tracking/track-button";
import { formatRecency } from "@/lib/format";
import type { Verdict } from "@/lib/health/types";
import { packagePath } from "@/lib/paths";
import type { RepoPackage, RepoReport } from "@/lib/repo";
import { AttentionList, KindTag } from "./attention-list";
import { DependencyChanges } from "./dependency-changes";

type Ready = Extract<RepoPackage, { state: "ready" }>;
const isReady = (pkg: RepoPackage): pkg is Ready => pkg.state === "ready";
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function RepoReportView({ report }: { report: RepoReport }) {
  const { manifest, packages } = report;
  const ready = packages.filter(isReady);
  const pending = packages.filter((pkg) => pkg.state === "pending");
  const attention = ready.filter((pkg) => pkg.verdict !== "healthy");
  const healthy = ready.filter((pkg) => pkg.verdict === "healthy");
  const count = (verdict: Verdict) => ready.filter((pkg) => pkg.verdict === verdict).length;

  return (
    <article className="flex flex-col gap-10">
      <header className="flex flex-col gap-4">
        <p className="text-sm text-muted">Repository report</p>
        <h1 className="font-mono text-3xl font-semibold tracking-tight break-all sm:text-4xl">
          {manifest.fullName}
        </h1>
        <p className="max-w-2xl text-lg text-pretty">
          <Summary total={packages.length} checked={ready.length} flagged={attention.length} />
        </p>
        <p className="text-sm text-muted">
          {plural(packages.length, "dependency", "dependencies")} from{" "}
          {plural(manifest.manifests, "package.json file")} at{" "}
          <a
            href={`${manifest.url}/tree/${manifest.sha}`}
            className="font-mono underline decoration-line-strong underline-offset-4 hover:decoration-ink"
          >
            {manifest.branch}@{manifest.sha.slice(0, 7)}
          </a>
          {manifest.omitted > 0 && `, plus ${manifest.omitted} more past the limit of 150`}. Checked
          against GitHub {formatRecency(report.fetchedAt, new Date(report.evaluatedAt))}.
        </p>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {(["avoid", "caution", "healthy"] as const).map((verdict) => (
              <li key={verdict} className="flex items-center gap-2">
                <span
                  className={`size-2 rounded-full ${TONE_STYLES[VERDICTS[verdict].tone].dot}`}
                  aria-hidden
                />
                <span className="font-medium tabular-nums">{count(verdict)}</span>
                <span className="text-muted">{VERDICTS[verdict].label}</span>
              </li>
            ))}
          </ul>
          <TrackButton
            kind="repo"
            id={manifest.fullName}
            current={
              pending.length === 0
                ? {
                    sha: manifest.sha,
                    verdicts: Object.fromEntries(ready.map((pkg) => [pkg.name, pkg.verdict])),
                  }
                : undefined
            }
          />
        </div>
      </header>

      {manifest.lastChange && (
        <DependencyChanges
          change={manifest.lastChange}
          repoUrl={manifest.url}
          now={report.evaluatedAt}
        />
      )}

      {pending.length > 0 && <Progress checked={ready.length} total={packages.length} />}

      {attention.length > 0 && (
        <Section title="Needs attention">
          <AttentionList packages={attention} />
        </Section>
      )}

      <div className="flex flex-col gap-3">
        {healthy.length > 0 && (
          <Disclosure title="Looks dependable" meta={plural(healthy.length, "package")}>
            <PackageChips packages={healthy} />
          </Disclosure>
        )}
        {pending.length > 0 && (
          <Disclosure title="Still checking" meta={plural(pending.length, "package")}>
            <PackageChips packages={pending} />
          </Disclosure>
        )}
      </div>
    </article>
  );
}

function Summary({ total, checked, flagged }: { total: number; checked: number; flagged: number }) {
  if (total === 0) return <>No npm dependencies to check.</>;
  if (checked === 0) return <>Checking {total} dependencies…</>;
  if (flagged > 0) {
    return (
      <>
        {flagged} of {checked} {checked === total ? "" : "checked "}
        {checked === 1 ? "dependency needs" : "dependencies need"} a closer look.
      </>
    );
  }
  if (checked < total) return <>Nothing needs attention so far.</>;
  return <>Every dependency looks dependable.</>;
}

function Progress({ checked, total }: { checked: number; total: number }) {
  const percent = Math.round((checked / total) * 100);
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-line bg-sunken px-4 py-3 text-sm">
      <p>
        Checked {checked} of {total}. The rest are being checked now, and this page fills in as they
        finish.
      </p>
      <div
        role="progressbar"
        aria-label="Dependencies checked"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 overflow-hidden rounded-full bg-line"
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
      </div>
      <AutoRefresh pump seconds={1} />
    </div>
  );
}

function PackageChips({ packages }: { packages: RepoPackage[] }) {
  return (
    <ul className="flex flex-wrap gap-2 p-4">
      {packages.map((pkg) => (
        <li key={pkg.name}>
          <Link
            href={packagePath(pkg.name)}
            className="inline-flex items-center gap-2 rounded-lg border border-line px-2.5 py-1 font-mono text-sm hover:border-line-strong hover:bg-sunken"
          >
            {pkg.name}
            <KindTag kind={pkg.kind} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
