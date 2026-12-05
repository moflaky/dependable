import type { GitHubResource, RateLimitReading } from "@/lib/github/rate-limit";

/**
 * Shared state for protecting upstream budgets. It has to live in the database: on
 * serverless, every instance has its own memory, so in-memory counters protect nothing.
 */
export interface GuardStore {
  /** Counts one hit against `key` in the window starting at `windowStart`. Returns the total. */
  hit(key: string, windowStart: string): Promise<number>;
  /** Forgets windows that started before `before`. */
  prune(before: string): Promise<void>;
  recordBudget(reading: RateLimitReading): Promise<void>;
  budget(resource: GitHubResource): Promise<RateLimitReading | null>;
}

export class MemoryGuardStore implements GuardStore {
  private readonly hits = new Map<string, { windowStart: string; hits: number }>();
  private readonly budgets = new Map<GitHubResource, RateLimitReading>();

  async hit(key: string, windowStart: string) {
    const id = `${key}\u0000${windowStart}`;
    const hits = (this.hits.get(id)?.hits ?? 0) + 1;
    this.hits.set(id, { windowStart, hits });
    return hits;
  }

  async prune(before: string) {
    for (const [id, entry] of this.hits) {
      if (entry.windowStart < before) this.hits.delete(id);
    }
  }

  async recordBudget(reading: RateLimitReading) {
    this.budgets.set(reading.resource, reading);
  }

  async budget(resource: GitHubResource) {
    return this.budgets.get(resource) ?? null;
  }
}
