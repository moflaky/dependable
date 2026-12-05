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

export function AdvisoryList({ advisories, version }: { advisories: Advisory[]; version: string }) {
  if (advisories.length === 0) return null;

  return (
    <section aria-label="Known vulnerabilities">
      <h2 className="mb-3 text-sm font-medium text-muted">Known vulnerabilities in v{version}</h2>
      <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
        {advisories.map((advisory) => {
          const tone = TONE_STYLES[SEVERITY_TONE[advisory.severity]];
          return (
            <li key={advisory.id} className="flex items-start gap-3 px-4 py-3">
              <span
                className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-xs font-medium capitalize ${tone.soft} ${tone.text}`}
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
    </section>
  );
}
