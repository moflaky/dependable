import { STAT_GRID } from "./stat";

/** Static placeholder with the report's shape, so the page doesn't jump when data arrives. */
export function ReportSkeleton() {
  const block = "rounded-md bg-sunken";
  return (
    <div className="flex flex-col gap-10" aria-busy="true" aria-label="Loading report">
      <div className="flex flex-col gap-4">
        <div className={`${block} h-10 w-64`} />
        <div className={`${block} h-6 w-full max-w-xl`} />
        <div className={`${block} h-5 w-80`} />
        <div className={`${block} h-10 w-56 rounded-lg`} />
      </div>
      <div className={STAT_GRID}>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={`${block} h-14`} />
        ))}
      </div>
      <div className={`${block} h-20`} />
      <div className={`${block} h-48 rounded-xl`} />
    </div>
  );
}
