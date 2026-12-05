import type { StoredPackage } from "@/lib/db/store";
import { FRESH_FOR_MS } from "@/lib/report/load-report";

export interface PrewarmInput {
  /** Packages people are likely to look at: every curated alternative. */
  popular: string[];
  /** What the store already has for those. */
  stored: StoredPackage[];
  /** The oldest stored packages overall. */
  stalest: string[];
  now: Date;
  limit: number;
}

/**
 * What to refresh while nobody is waiting: popular packages that are missing or stale
 * first, so the first visitor gets a cached page, then whatever has gone longest unchecked.
 */
export function pickPrewarm({ popular, stored, stalest, now, limit }: PrewarmInput): string[] {
  const freshSince = now.getTime() - FRESH_FOR_MS;
  const fresh = new Set(
    stored.filter((p) => new Date(p.fetchedAt).getTime() > freshSince).map((p) => p.name),
  );
  const due = popular.filter((name) => !fresh.has(name));
  return [...new Set([...due, ...stalest])].slice(0, limit);
}
