import type { Finding } from "@/lib/health/types";
import { TONE_STYLES } from "./tone";

const CATEGORY_LABELS: Record<Finding["category"], string> = {
  maintenance: "Maintenance",
  security: "Security",
  adoption: "Adoption",
  compatibility: "Compatibility",
};

/** Findings as a list. Framed as a card on its own; unframed inside a disclosure. */
export function FindingList({
  findings,
  framed = true,
}: {
  findings: Finding[];
  framed?: boolean;
}) {
  if (findings.length === 0) return null;
  const frame = framed ? "rounded-xl border border-line bg-surface" : "";

  return (
    <ul className={`divide-y divide-line ${frame}`}>
      {findings.map((finding) => (
        <li key={finding.id} className="flex gap-3 px-4 py-3.5">
          <span
            className={`mt-2 size-2 shrink-0 rounded-full ${TONE_STYLES[finding.tone].dot}`}
            aria-hidden
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <p className="font-medium">{finding.title}</p>
              <p className="text-xs text-muted">{CATEGORY_LABELS[finding.category]}</p>
            </div>
            <p className="mt-0.5 text-sm text-pretty text-muted">{finding.detail}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
