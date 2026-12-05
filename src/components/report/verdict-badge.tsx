import type { Verdict } from "@/lib/health/types";
import { TONE_STYLES, VERDICTS } from "./tone";

export function VerdictBadge({ verdict, size = "md" }: { verdict: Verdict; size?: "sm" | "md" }) {
  const { label, tone } = VERDICTS[verdict];
  const styles = TONE_STYLES[tone];
  const sizing = size === "sm" ? "gap-1.5 px-2 py-0.5 text-xs" : "gap-2 px-3 py-1 text-sm";

  return (
    <span
      className={`inline-flex items-center rounded-full font-medium ${styles.soft} ${styles.text} ${sizing}`}
    >
      <span className={`size-1.5 rounded-full ${styles.dot}`} aria-hidden />
      {label}
    </span>
  );
}
