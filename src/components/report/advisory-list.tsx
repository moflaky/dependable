import type { Advisory, Severity } from "@/lib/osv/client";
import type { Tone } from "@/lib/health/types";
import { TONE_STYLES } from "./tone";

const SEVERITY_TONE: Record<Severity, Tone> = {
  critical: "bad",
  high: "bad",
  moderate: "warn",
  low: "neutral",
  unknown: "neutral",
};

export function AdvisoryList({ advisories }: { advisories: Advisory[] }) {
  if (advisories.length === 0) return null;

  return (
    <ul className="divide-y divide-line border-y border-line">
      {advisories.map((advisory) => {
        const tone = TONE_STYLES[SEVERITY_TONE[advisory.severity]];
        return (
          <li key={advisory.id} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 py-3">
            <span
              className={`mt-0.5 self-start justify-self-start rounded-xs border px-1.5 py-px text-[0.6875rem] font-semibold tracking-[0.07em] uppercase ${tone.border} ${tone.text}`}
            >
              {advisory.severity}
            </span>
            <a href={advisory.url} className="min-w-0 text-sm hover:underline">
              {advisory.summary}
              <span className="ml-2 font-mono text-xs text-muted">{advisory.id}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
