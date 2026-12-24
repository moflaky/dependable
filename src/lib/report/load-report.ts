import type { ReportStore, Snapshot, StoredPackage } from "@/lib/db/store";
import { evaluate } from "@/lib/health/evaluate";
import { lastWeek } from "@/lib/health/rules";
import type { Health, Signals } from "@/lib/health/types";
import { isValidPackageName, normalizePackageName } from "@/lib/npm/package-name";

/** How long stored signals count as fresh before we go back upstream. */
export const FRESH_FOR_MS = 6 * 60 * 60 * 1000;
export const HISTORY_DAYS = 90;

export interface PackageReport {
  name: string;
  signals: Signals;
  health: Health;
  fetchedAt: string;
  /** The "now" the health rules ran against. The UI measures ages from it too. */
  evaluatedAt: string;
  /**
   * Why older stored data is being shown, if it is: the sources didn't answer
   * (`unreachable`), or refreshing was deferred to the queue (`pending`).
   */
  stale: false | "unreachable" | "pending";
  history: Snapshot[];
}

export type ReportResult =
  | { status: "ok"; report: PackageReport }
  | { status: "invalid-name" }
  | { status: "not-found" }
  | { status: "unavailable" }
  /** Nothing stored and fetching was deferred: the package is waiting in the refresh queue. */
  | { status: "pending" };

export interface LoadOptions {
  /**
   * Whether this call may go upstream. When false, only stored data is served, so
   * callers can decide who gets to spend upstream requests before they're spent.
   */
  refresh?: boolean;
  /** How old stored signals may be and still be served without refetching. */
  freshForMs?: number;
}

/** True when a result is missing or out of date because fetching was deferred. */
export function needsRefresh(result: ReportResult): boolean {
  return (
    result.status === "pending" || (result.status === "ok" && result.report.stale === "pending")
  );
}

export interface ReportDependencies {
  store: ReportStore;
  collect: (name: string) => Promise<Signals | null>;
  now: () => Date;
}

const inFlight = new Map<string, Promise<Signals | null>>();

/** Concurrent requests for the same package share one upstream fetch. */
function collectOnce(name: string, collect: ReportDependencies["collect"]) {
  const pending = inFlight.get(name) ?? collect(name).finally(() => inFlight.delete(name));
  inFlight.set(name, pending);
  return pending;
}

function snapshotOf(signals: Signals, health: Health, now: Date): Snapshot {
  return {
    day: now.toISOString().slice(0, 10),
    weeklyDownloads: lastWeek(signals.downloads),
    stars: signals.github?.stars ?? null,
    openIssues: signals.github?.openIssues ?? null,
    verdict: health.verdict,
  };
}

/** The store is a cache, not a dependency: if it is down, carry on without it. */
async function safely<T>(operation: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    console.error("[dependable] store error", error);
    return fallback;
  }
}

/**
 * Stale-while-error read-through cache over the upstream APIs:
 * fresh stored data is served as-is; otherwise we refetch, and if that fails
 * we serve the last good copy marked stale rather than an error page.
 */
export async function loadReport(
  input: string,
  deps: ReportDependencies,
  { refresh = true, freshForMs = FRESH_FOR_MS }: LoadOptions = {},
): Promise<ReportResult> {
  const name = normalizePackageName(input);
  if (!isValidPackageName(name)) return { status: "invalid-name" };

  const { store } = deps;
  const now = deps.now();
  const stored = await safely(() => store.find(name), null);

  const build = async (
    entry: StoredPackage,
    stale: PackageReport["stale"],
  ): Promise<ReportResult> => ({
    status: "ok",
    report: {
      name: entry.name,
      signals: entry.signals,
      // Recomputed on every read so rule changes apply to stored data immediately.
      health: evaluate(entry.signals, now),
      fetchedAt: entry.fetchedAt,
      evaluatedAt: now.toISOString(),
      stale,
      history: await safely(() => store.history(name, HISTORY_DAYS), []),
    },
  });

  if (stored && now.getTime() - new Date(stored.fetchedAt).getTime() < freshForMs) {
    return build(stored, false);
  }

  if (!refresh) return stored ? build(stored, "pending") : { status: "pending" };

  try {
    const signals = await collectOnce(name, deps.collect);
    if (!signals) return { status: "not-found" };

    const health = evaluate(signals, now);
    const entry = { name, signals, verdict: health.verdict, fetchedAt: now.toISOString() };
    await safely(() => store.save(entry, snapshotOf(signals, health, now)), undefined);
    return build(entry, false);
  } catch (error) {
    console.error(`[dependable] refresh failed for ${name}`, error);
    return stored ? build(stored, "unreachable") : { status: "unavailable" };
  }
}
