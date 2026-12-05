import { eq, lt, sql } from "drizzle-orm";
import type { GitHubResource, RateLimitReading } from "@/lib/github/rate-limit";
import type { Database } from "./drizzle-store";
import type { GuardStore } from "./guard-store";
import { apiBudgets, rateLimits } from "./schema";

export class DrizzleGuardStore implements GuardStore {
  constructor(private readonly db: Database) {}

  async hit(key: string, windowStart: string): Promise<number> {
    // One atomic statement, so concurrent instances can't both read the same count.
    const [row] = await this.db
      .insert(rateLimits)
      .values({ key, windowStart: new Date(windowStart), hits: 1 })
      .onConflictDoUpdate({
        target: [rateLimits.key, rateLimits.windowStart],
        set: { hits: sql`${rateLimits.hits} + 1` },
      })
      .returning({ hits: rateLimits.hits });
    return row.hits;
  }

  async prune(before: string): Promise<void> {
    await this.db.delete(rateLimits).where(lt(rateLimits.windowStart, new Date(before)));
  }

  async recordBudget(reading: RateLimitReading): Promise<void> {
    const row = { ...reading, resetAt: new Date(reading.resetAt) };
    await this.db
      .insert(apiBudgets)
      .values(row)
      .onConflictDoUpdate({ target: apiBudgets.resource, set: row });
  }

  async budget(resource: GitHubResource): Promise<RateLimitReading | null> {
    const [row] = await this.db
      .select()
      .from(apiBudgets)
      .where(eq(apiBudgets.resource, resource))
      .limit(1);
    return row ? { ...row, resetAt: row.resetAt.toISOString() } : null;
  }
}
