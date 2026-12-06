import Link from "next/link";
import type { ComponentProps } from "react";

const VARIANTS = {
  primary: "bg-ink text-bg hover:bg-ink/85",
  secondary: "border border-line-strong bg-surface hover:border-ink/40 hover:bg-sunken",
};

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: keyof typeof VARIANTS };

/** A link that looks like a button, for primary navigation actions. */
export function ButtonLink({ variant = "primary", className = "", ...props }: ButtonLinkProps) {
  return (
    <Link
      {...props}
      className={`inline-flex h-9 items-center justify-center gap-2 rounded-sm px-3.5 text-sm font-medium transition-colors ${VARIANTS[variant]} ${className}`}
    />
  );
}
