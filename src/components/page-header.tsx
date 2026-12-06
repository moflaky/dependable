import type { ReactNode } from "react";

/** A page's title block: a small-caps kicker, a serif title, and a line of context. */
export function PageHeader({
  kicker,
  title,
  children,
}: {
  kicker: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <header className="flex max-w-2xl flex-col gap-3">
      <p className="eyebrow">{kicker}</p>
      <h1 className="font-serif text-[2.5rem] leading-none font-medium tracking-[-0.02em] text-balance">
        {title}
      </h1>
      {children && <div className="text-pretty text-muted">{children}</div>}
    </header>
  );
}
