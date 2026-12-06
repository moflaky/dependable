import Link from "next/link";
import { Container } from "./container";

export function SiteHeader() {
  return (
    <header className="border-b border-line">
      <Container className="flex h-14 items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <Mark />
          dependable
        </Link>
        <nav className="flex items-center gap-5 text-sm text-muted">
          <Link href="/tracked" className="hover:text-ink">
            Tracked
          </Link>
          <Link href="/compare" className="hover:text-ink">
            Compare
          </Link>
          <Link href="/about" className="hover:text-ink">
            How it works
          </Link>
        </nav>
      </Container>
    </header>
  );
}

function Mark() {
  return (
    <svg viewBox="0 0 16 16" className="size-4 text-good" aria-hidden>
      <rect x="1" y="1" width="14" height="14" rx="3.5" fill="currentColor" />
      <path d="m4.5 8.2 2.2 2.2 4.8-4.8" stroke="var(--surface)" strokeWidth="1.8" fill="none" />
    </svg>
  );
}
