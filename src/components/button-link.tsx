import Link from "next/link";
import type { ComponentProps } from "react";

const VARIANTS = {
  primary: "bg-ink text-bg hover:opacity-90",
  secondary: "border border-line-strong bg-surface hover:bg-sunken",
};

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: keyof typeof VARIANTS };

/** A link that looks like a button, for primary navigation actions. */
export function ButtonLink({ variant = "primary", className = "", ...props }: ButtonLinkProps) {
  return (
    <Link
      {...props}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-opacity ${VARIANTS[variant]} ${className}`}
    />
  );
}
