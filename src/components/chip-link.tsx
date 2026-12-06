import Link from "next/link";
import type { ReactNode } from "react";

/** A small ruled link for a package name, with a muted prefix such as "vs" or "+". */
export function ChipLink({
  href,
  prefix,
  children,
}: {
  href: string;
  prefix: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="inline-flex items-baseline gap-2 rounded-xs border border-line-strong bg-surface px-2.5 py-1 font-mono text-[0.8125rem] transition-colors hover:border-ink/50 hover:bg-sunken"
    >
      <span className="font-sans text-xs text-muted" aria-hidden>
        {prefix}
      </span>
      {children}
    </Link>
  );
}
