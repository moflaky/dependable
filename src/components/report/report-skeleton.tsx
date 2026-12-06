import { STAT_GRID } from "./stat";

/** Static placeholder with the report's shape, so the page doesn't jump when data arrives. */
export function ReportSkeleton() {
  const block = "rounded-xs bg-sunken";
  return (
    <div className="flex flex-col gap-10" aria-busy="true" aria-label="Loading report">
      <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex flex-col gap-3">
          <div className={`${block} h-3 w-32`} />
          <div className={`${block} h-11 w-56`} />
          <div className={`${block} h-6 w-full max-w-xl`} />
        </div>
        <div className={`${block} h-[4.5rem] w-52`} />
      </div>
      <div className={`${block} h-9 w-full`} />
      <div className={STAT_GRID}>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={`${block} h-14`} />
        ))}
      </div>
      <div className={`${block} h-20`} />
      <div className={`${block} h-48`} />
    </div>
  );
}
