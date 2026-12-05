import Link from "next/link";
import type { ReactNode } from "react";

/** A small bordered link for a package name, with a muted prefix such as "vs" or "+". */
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
      className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 font-mono text-sm hover:border-line-strong hover:bg-sunken"
    >
      <span className="text-muted" aria-hidden>
        {prefix}
      </span>
      {children}
    </Link>
  );
}
