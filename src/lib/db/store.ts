import type { Signals, Verdict } from "@/lib/health/types";

/**
 * Persistence for package reports, kept behind an interface so the report service
 * doesn't know or care whether it is talking to Neon, embedded PGlite, or memory.
 */

export interface StoredPackage {
  name: string;
  signals: Signals;
  verdict: Verdict;
  fetchedAt: string;
}

export interface Snapshot {
  day: string;
  weeklyDownloads: number;
  stars: number | null;
  openIssues: number | null;
  verdict: Verdict;
}

export interface RecentCheck {
  name: string;
  verdict: Verdict;
  fetchedAt: string;
}

/** When a stored package was last fetched, without the rest of its row. */
export interface FetchTime {
  name: string;
  fetchedAt: string;
}

export interface ReportStore {
  find(name: string): Promise<StoredPackage | null>;
  /** Every stored package among `names`, in no particular order. */
  findMany(names: string[]): Promise<StoredPackage[]>;
  /**
   * Like `findMany`, but leaves `signals` behind. They are nearly all of a row's size, and
   * the hosted database meters what it sends back.
   */
  fetchTimes(names: string[]): Promise<FetchTime[]>;
  /** Upserts the package and that day's snapshot. */
  save(entry: StoredPackage, snapshot: Snapshot): Promise<void>;
  /** Snapshots oldest first, at most `limit` of the latest. */
  history(name: string, limit: number): Promise<Snapshot[]>;
  recent(limit: number): Promise<RecentCheck[]>;
  /** Names of packages fetched before `before`, oldest first: candidates for a refresh. */
  stalest(before: string, limit: number): Promise<string[]>;
}

/** Process-local store: the test double, and the fallback when no database is configured. */
export class MemoryStore implements ReportStore {
  private readonly packages = new Map<string, StoredPackage>();
  private readonly snapshots = new Map<string, Map<string, Snapshot>>();

  async find(name: string) {
    return this.packages.get(name) ?? null;
  }

  async findMany(names: string[]) {
    return names.flatMap((name) => this.packages.get(name) ?? []);
  }

  async fetchTimes(names: string[]) {
    return (await this.findMany(names)).map(({ name, fetchedAt }) => ({ name, fetchedAt }));
  }

  async save(entry: StoredPackage, snapshot: Snapshot) {
    this.packages.set(entry.name, entry);
    const days = this.snapshots.get(entry.name) ?? new Map<string, Snapshot>();
    days.set(snapshot.day, snapshot);
    this.snapshots.set(entry.name, days);
  }

  async history(name: string, limit: number) {
    const days = [...(this.snapshots.get(name)?.values() ?? [])];
    return days.sort((a, b) => a.day.localeCompare(b.day)).slice(-limit);
  }

  async recent(limit: number) {
    return [...this.packages.values()]
      .sort((a, b) => b.fetchedAt.localeCompare(a.fetchedAt))
      .slice(0, limit)
      .map(({ name, verdict, fetchedAt }) => ({ name, verdict, fetchedAt }));
  }

  async stalest(before: string, limit: number) {
    return [...this.packages.values()]
      .filter((entry) => entry.fetchedAt < before)
      .sort((a, b) => a.fetchedAt.localeCompare(b.fetchedAt))
      .slice(0, limit)
      .map((entry) => entry.name);
  }
}
