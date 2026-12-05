import type { ReactNode } from "react";

export interface StatProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
}

export function Stat({ label, value, hint }: StatProps) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-xs font-medium tracking-wide text-muted uppercase">{label}</dt>
      <dd className="font-mono text-lg font-medium tabular-nums">{value}</dd>
      {hint && <dd className="text-xs text-muted">{hint}</dd>}
    </div>
  );
}

/** Shared with the loading skeleton so both lay out identically. */
export const STAT_GRID = "grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-4";

export function StatGrid({ stats }: { stats: StatProps[] }) {
  return (
    <dl className={STAT_GRID}>
      {stats.map((stat) => (
        <Stat key={stat.label} {...stat} />
      ))}
    </dl>
  );
}
