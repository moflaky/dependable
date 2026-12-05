import type { ReactNode } from "react";

interface DisclosureProps {
  title: string;
  /** Short context shown beside the title while collapsed, e.g. "9 strengths". */
  meta?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}

/** Collapsible section on native <details>: keyboard and screen-reader support for free, no JS. */
export function Disclosure({ title, meta, defaultOpen, children }: DisclosureProps) {
  return (
    <details open={defaultOpen} className="group rounded-xl border border-line bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3.5 select-none [&::-webkit-details-marker]:hidden">
        <span className="font-medium">{title}</span>
        <span className="flex items-center gap-3 text-sm text-muted">
          {meta}
          <Chevron />
        </span>
      </summary>
      <div className="border-t border-line">{children}</div>
    </details>
  );
}

function Chevron() {
  return (
    <svg viewBox="0 0 16 16" className="size-4 group-open:rotate-180" aria-hidden>
      <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
