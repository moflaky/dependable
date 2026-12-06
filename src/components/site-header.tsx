import Link from "next/link";
import { Container } from "./container";

const NAV = [
  { href: "/tracked", label: "Tracked" },
  { href: "/compare", label: "Compare" },
  { href: "/about", label: "How it works" },
];

/** The masthead: a typeset name over a double rule, like the top of a printed report. */
export function SiteHeader() {
  return (
    <header className="border-b-[3px] border-double border-ink/80">
      <Container className="flex h-16 items-center justify-between gap-6">
        <Link href="/" className="group flex items-baseline gap-3">
          <span className="font-serif text-[1.5rem] leading-none font-semibold tracking-[-0.02em]">
            dependable
          </span>
          <span className="eyebrow hidden translate-y-[-2px] border-l border-line-strong pl-3 sm:inline">
            npm dependency reports
          </span>
        </Link>
        <nav className="flex items-center gap-5 text-sm text-muted">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="underline-offset-[6px] transition-colors hover:text-ink hover:underline"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </Container>
    </header>
  );
}
