import type { ReactNode } from "react";

/** A labelled block of a page. The small muted heading keeps hierarchy below the page title. */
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
    <section aria-label={title} className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-sm font-medium text-muted">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
