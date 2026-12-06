import type { ReactNode } from "react";

export interface StatProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
}

/** One recorded figure: a small-caps field name over a serif value. */
export function Stat({ label, value, hint }: StatProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 border-l border-line pl-4">
      <dt className="eyebrow">{label}</dt>
      <dd className="figure text-[1.6rem] leading-none font-medium tracking-[-0.01em]">{value}</dd>
      {hint && <dd className="text-xs text-muted">{hint}</dd>}
    </div>
  );
}

/** Shared with the loading skeleton so both lay out identically. */
export const STAT_GRID = "grid grid-cols-2 gap-x-2 gap-y-6 sm:grid-cols-4";

export function StatGrid({ stats }: { stats: StatProps[] }) {
  return (
    <dl className={STAT_GRID}>
      {stats.map((stat) => (
        <Stat key={stat.label} {...stat} />
      ))}
    </dl>
  );
}
