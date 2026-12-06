import { StatGrid, type StatProps } from "@/components/report/stat";
import { TONE_STYLES, VERDICTS } from "@/components/report/tone";
import type { Verdict } from "@/lib/health/types";
import type { Snapshot } from "@/lib/tracking/history";
import type { RollUp } from "@/lib/tracking/rollup";
import { Trend } from "./trend";

const ORDER: Verdict[] = ["avoid", "caution", "healthy"];

const names = (list: string[]) =>
  list.length <= 2 ? list.join(", ") : `${list.slice(0, 2).join(", ")} and ${list.length - 2} more`;

function stats(rollup: RollUp): StatProps[] {
  const { total, counts, pending, behind, worse, better } = rollup;
  const flagged = counts.avoid + counts.caution;
  return [
    {
      label: "Looks dependable",
      value: total ? `${Math.round((counts.healthy / total) * 100)}%` : "–",
      hint: `of ${total} unique package${total === 1 ? "" : "s"}${pending ? `, ${pending} still checking` : ""}`,
    },
    {
      label: "Need a look",
      value: flagged,
      hint: flagged
        ? `${counts.avoid} think twice, ${counts.caution} use with care`
        : "Nothing flagged",
    },
    {
      label: "Behind a major",
      value: behind.length,
      hint: "Range can't install the latest",
    },
    {
      label: "Since you looked",
      value: worse.length
        ? `${worse.length} worse`
        : better.length
          ? `${better.length} better`
          : "Same",
      hint: worse.length ? names(worse) : better.length ? names(better) : "No verdict changed",
    },
  ];
}

/** One bar per repository, split by verdict. Still-checking packages are a count, not a segment. */
function VerdictBar({ counts }: { counts: Record<Verdict, number> }) {
  const total = ORDER.reduce((sum, v) => sum + counts[v], 0);
  if (total === 0) return <div className="h-2 flex-1 rounded-full bg-sunken" />;
  return (
    <div className="flex h-2 flex-1 overflow-hidden rounded-full bg-sunken">
      {ORDER.map(
        (verdict) =>
          counts[verdict] > 0 && (
            <div
              key={verdict}
              className={TONE_STYLES[VERDICTS[verdict].tone].dot}
              style={{ width: `${(counts[verdict] / total) * 100}%` }}
            />
          ),
      )}
    </div>
  );
}

function BarRow({
  label,
  counts,
  pending,
  strong = false,
}: {
  label: string;
  counts: Record<Verdict, number>;
  pending: number;
  strong?: boolean;
}) {
  const summary = ORDER.map((v) => `${counts[v]} ${VERDICTS[v].label.toLowerCase()}`).join(", ");
  return (
    <li className="grid grid-cols-[minmax(0,10rem)_1fr] items-center gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,12rem)_1fr_9rem]">
      <span className={`truncate font-mono text-sm ${strong ? "font-medium" : "text-muted"}`}>
        {label}
      </span>
      <div className="flex items-center" role="img" aria-label={`${label}: ${summary}`}>
        <VerdictBar counts={counts} />
      </div>
      <span className="col-span-2 text-xs text-muted tabular-nums sm:col-span-1 sm:text-right">
        {counts.avoid} · {counts.caution} · {counts.healthy}
        {pending > 0 && ` +${pending} checking`}
      </span>
    </li>
  );
}

export function RollUpSummary({ rollup, history }: { rollup: RollUp; history: Snapshot[] }) {
  return (
    <section aria-label="Everything tracked" className="flex flex-col gap-6">
      <StatGrid stats={stats(rollup)} />

      {rollup.repos.length > 0 && (
        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-medium text-muted">Verdicts by repository</h2>
          <ul className="flex flex-col gap-2.5">
            {rollup.repos.length > 1 && (
              <BarRow label="Everything" counts={rollup.counts} pending={rollup.pending} strong />
            )}
            {rollup.repos.map((repo) => (
              <BarRow
                key={repo.id}
                label={repo.fullName}
                counts={repo.counts}
                pending={repo.pending}
              />
            ))}
          </ul>
          <p className="flex flex-wrap gap-x-4 text-xs text-muted">
            {ORDER.map((verdict) => (
              <span key={verdict} className="flex items-center gap-1.5">
                <span
                  className={`size-1.5 rounded-full ${TONE_STYLES[VERDICTS[verdict].tone].dot}`}
                  aria-hidden
                />
                {VERDICTS[verdict].label}
              </span>
            ))}
          </p>
        </div>
      )}
      <Trend history={history} />
    </section>
  );
}
