import type { Finding } from "@/lib/health/types";
import { TONE_STYLES } from "./tone";

const CATEGORY_LABELS: Record<Finding["category"], string> = {
  maintenance: "Maintenance",
  security: "Security",
  adoption: "Adoption",
  compatibility: "Compatibility",
};

/**
 * Findings as ruled entries: a tone mark, the finding, and its category in the margin.
 * `framed` adds the outer rules when the list stands on its own.
 */
export function FindingList({
  findings,
  framed = true,
}: {
  findings: Finding[];
  framed?: boolean;
}) {
  if (findings.length === 0) return null;

  return (
    <ul className={`divide-y divide-line ${framed ? "border-y border-line" : ""}`}>
      {findings.map((finding) => (
        <li
          key={finding.id}
          className="grid grid-cols-[0.75rem_minmax(0,1fr)] gap-x-3 py-3.5 sm:grid-cols-[0.75rem_minmax(0,1fr)_7.5rem]"
        >
          <span className={`mt-[0.45rem] size-2 ${TONE_STYLES[finding.tone].dot}`} aria-hidden />
          <div className="flex flex-col gap-0.5">
            <p className="font-medium">{finding.title}</p>
            <p className="text-sm text-pretty text-muted">{finding.detail}</p>
          </div>
          <p className="eyebrow col-start-2 mt-1 sm:col-start-3 sm:mt-[0.2rem] sm:text-right">
            {CATEGORY_LABELS[finding.category]}
          </p>
        </li>
      ))}
    </ul>
  );
}
