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
    <article className="numbered flex flex-col gap-12">
      <div className="flex flex-col gap-6">
        <header className="grid gap-8 sm:grid-cols-[minmax(0,1fr)_15rem] sm:items-start">
          <div className="flex min-w-0 flex-col gap-3">
            <p className="eyebrow">
              Repository report <span className="text-line-strong">/</span>{" "}
              <a
                href={`${manifest.url}/tree/${manifest.sha}`}
                className="font-mono tracking-normal normal-case underline-offset-4 hover:text-ink hover:underline"
              >
                {manifest.branch}@{manifest.sha.slice(0, 7)}
              </a>
            </p>
            <h1 className="font-mono text-[2rem] leading-[1.05] font-medium tracking-[-0.035em] break-all sm:text-[2.75rem]">
              {manifest.fullName}
            </h1>
            <p className="max-w-2xl font-serif text-xl leading-snug text-pretty">
              <Summary total={packages.length} checked={ready.length} flagged={attention.length} />
            </p>
          </div>
          <Tally count={count} />
        </header>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-y border-line py-3">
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
          <p className="text-sm text-muted">
            {plural(packages.length, "dependency", "dependencies")} from{" "}
            {plural(manifest.manifests, "package.json file")}
            {manifest.omitted > 0 && `, plus ${manifest.omitted} past the limit of 150`}. Checked
            against GitHub {formatRecency(report.fetchedAt, new Date(report.evaluatedAt))}.
          </p>
        </div>

        {pending.length > 0 && <Progress checked={ready.length} total={packages.length} />}
      </div>

      {manifest.lastChange && (
        <DependencyChanges
          change={manifest.lastChange}
          repoUrl={manifest.url}
          now={report.evaluatedAt}
        />
      )}

      {attention.length > 0 && (
        <Section title="Needs attention">
          <AttentionList packages={attention} />
        </Section>
      )}

      {(healthy.length > 0 || pending.length > 0) && (
        <Section title="Everything else">
          <div>
            {healthy.length > 0 && (
              <Disclosure title="Looks dependable" meta={plural(healthy.length, "package")}>
                <PackageColumns packages={healthy} />
              </Disclosure>
            )}
            {pending.length > 0 && (
              <Disclosure title="Still checking" meta={plural(pending.length, "package")}>
                <PackageColumns packages={pending} />
              </Disclosure>
            )}
          </div>
        </Section>
      )}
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

/** The verdict count as a small ledger: the repository's equivalent of a stamp. */
function Tally({ count }: { count: (verdict: Verdict) => number }) {
  return (
    <dl className="flex flex-col border-t border-ink">
      {(["avoid", "caution", "healthy"] as const).map((verdict) => (
        <div
          key={verdict}
          className="flex items-baseline justify-between gap-4 border-b border-line py-1.5"
        >
          <dt className="flex items-center gap-2 text-sm">
            <span className={`size-2 ${TONE_STYLES[VERDICTS[verdict].tone].dot}`} aria-hidden />
            {VERDICTS[verdict].label}
          </dt>
          <dd className="figure text-2xl leading-none font-medium">{count(verdict)}</dd>
        </div>
      ))}
    </dl>
  );
}

function Progress({ checked, total }: { checked: number; total: number }) {
  const percent = Math.round((checked / total) * 100);
  return (
    <div className="flex flex-col gap-2.5 text-sm">
      <p className="flex justify-between gap-4">
        <span>The rest are being checked now. This page fills in as they finish.</span>
        <span className="figure shrink-0 text-base">
          {checked}/{total}
        </span>
      </p>
      <div
        role="progressbar"
        aria-label="Dependencies checked"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1 bg-line"
      >
        <div
          className="h-full bg-ink transition-[width] duration-500 ease-out"
          style={{ width: `${percent}%` }}
        />
      </div>
      <AutoRefresh pump seconds={1} />
    </div>
  );
}

/** Names set in columns, like an index: no boxes, just the list. */
function PackageColumns({ packages }: { packages: RepoPackage[] }) {
  return (
    <ul className="columns-2 gap-x-8 sm:columns-3">
      {packages.map((pkg) => (
        <li key={pkg.name} className="flex items-baseline gap-2 py-0.5 break-inside-avoid">
          <Link
            href={packagePath(pkg.name)}
            className="truncate font-mono text-[0.8125rem] underline-offset-4 hover:underline"
          >
            {pkg.name}
          </Link>
          <KindTag kind={pkg.kind} />
        </li>
      ))}
    </ul>
  );
}
