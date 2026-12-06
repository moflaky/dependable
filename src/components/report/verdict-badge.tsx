import type { Verdict } from "@/lib/health/types";
import { TONE_STYLES, VERDICTS } from "./tone";

/** The verdict as a small label in running lists: a square mark and small caps, no pill. */
export function VerdictBadge({ verdict, size = "md" }: { verdict: Verdict; size?: "sm" | "md" }) {
  const { label, tone } = VERDICTS[verdict];
  const styles = TONE_STYLES[tone];
  const sizing =
    size === "sm"
      ? "gap-1.5 text-[0.6875rem] tracking-[0.07em]"
      : "gap-2 border px-2 py-0.5 text-xs tracking-[0.07em] rounded-xs " + styles.border;

  return (
    <span
      className={`inline-flex shrink-0 items-center font-semibold whitespace-nowrap uppercase ${styles.text} ${sizing}`}
    >
      <span className={`size-1.5 ${styles.dot}`} aria-hidden />
      {label}
    </span>
  );
}

/**
 * The verdict at the top of a report, set like an inspector's stamp: a double rule in the
 * verdict's color around a serif label.
 */
export function VerdictStamp({ verdict, caption }: { verdict: Verdict; caption?: string }) {
  const { label, tone } = VERDICTS[verdict];
  const styles = TONE_STYLES[tone];
  return (
    <div
      className={`inline-flex flex-col gap-1.5 rounded-xs border-[3px] border-double px-4 pt-2.5 pb-3 ${styles.border} ${styles.text}`}
    >
      <span className="text-[0.625rem] leading-none font-semibold tracking-[0.14em] uppercase opacity-85">
        {caption ?? "Verdict"}
      </span>
      <span className="font-serif text-[1.625rem] leading-none font-semibold tracking-[-0.01em] whitespace-nowrap">
        {label}
      </span>
    </div>
  );
}
