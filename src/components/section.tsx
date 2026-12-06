import type { ReactNode } from "react";

/**
 * A numbered part of a report: an ink rule, the section number in the margin, a serif
 * heading. Numbers come from a CSS counter on the nearest `.numbered` ancestor, so they
 * stay in order whichever sections a page ends up showing.
 */
export function Section({
  title,
  action,
  children,
}: {
  title: string;
  /** Optional link or control aligned to the right of the heading. */
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="numbered-item grid gap-x-6 gap-y-4 border-t border-ink pt-3.5 sm:grid-cols-[3.5rem_minmax(0,1fr)]"
    >
      <p className="section-number eyebrow hidden pt-[0.45rem] tabular-nums sm:block" aria-hidden />
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="font-serif text-[1.375rem] leading-tight font-medium tracking-[-0.01em]">
            {title}
          </h2>
          {action}
        </div>
        {children}
      </div>
    </section>
  );
}
