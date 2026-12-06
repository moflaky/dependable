import { Sparkline } from "@/components/report/sparkline";
import { needsALook, type Snapshot, TREND_FROM } from "@/lib/tracking/history";

const day = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

/** "Need a look" over the last month, from totals this browser kept on each visit. */
export function Trend({ history }: { history: Snapshot[] }) {
  const values = needsALook(history);
  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-sm font-medium text-muted">Need a look, over time</h2>
      {history.length < TREND_FROM ? (
        <p className="text-sm text-muted">
          The trend starts once you&apos;ve checked in here on {TREND_FROM} different days.
          It&apos;s kept in this browser, as daily totals only.
        </p>
      ) : (
        <>
          <Sparkline
            values={values}
            color="text-warn"
            className="h-14"
            label={`Packages needing a look, from ${values[0]} on ${day(history[0].day)} to ${values.at(-1)} today`}
          />
          <p className="flex justify-between text-xs text-muted tabular-nums">
            <span>
              {day(history[0].day)} · {values[0]}
            </span>
            <span>today · {values.at(-1)}</span>
          </p>
        </>
      )}
    </div>
  );
}
