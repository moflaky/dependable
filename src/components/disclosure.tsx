import type { ReactNode } from "react";

interface DisclosureProps {
  title: string;
  /** Short context shown beside the title while collapsed, e.g. "9 strengths". */
  meta?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}

/**
 * A ruled, collapsible row on native <details>: keyboard and screen-reader support for
 * free, no JS. Stacked ones share their rules, like the lines of a form.
 */
export function Disclosure({ title, meta, defaultOpen, children }: DisclosureProps) {
  return (
    <details open={defaultOpen} className="group border-b border-line first-of-type:border-t">
      <summary className="flex cursor-pointer list-none items-baseline justify-between gap-4 py-3 select-none hover:text-ink [&::-webkit-details-marker]:hidden">
        <span className="flex items-baseline gap-3">
          <Marker />
          <span className="font-medium">{title}</span>
        </span>
        <span className="text-sm text-muted">{meta}</span>
      </summary>
      <div className="pb-5 pl-7">{children}</div>
    </details>
  );
}

function Marker() {
  return (
    <svg
      viewBox="0 0 12 12"
      className="size-3 shrink-0 translate-y-px text-muted transition-transform duration-200 ease-out group-open:rotate-45"
      aria-hidden
    >
      <path d="M6 1.5v9M1.5 6h9" stroke="currentColor" strokeWidth="1.25" />
    </svg>
  );
}
