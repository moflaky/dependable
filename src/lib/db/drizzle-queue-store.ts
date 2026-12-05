import { asc, count, inArray, sql } from "drizzle-orm";
import type { Database } from "./drizzle-store";
import type { QueueItem, QueuePriority, QueueStore } from "./queue-store";
import { refreshQueue } from "./schema";

export class DrizzleQueueStore implements QueueStore {
  constructor(private readonly db: Database) {}

  async enqueue(names: string[], priority: QueuePriority, now: string): Promise<void> {
    if (names.length === 0) return;
    const enqueuedAt = new Date(now);
    await this.db
      .insert(refreshQueue)
      // Postgres rejects an upsert that names the same row twice.
      .values([...new Set(names)].map((name) => ({ name, priority, enqueuedAt })))
      .onConflictDoUpdate({
        target: refreshQueue.name,
        set: { priority: sql`least(${refreshQueue.priority}, excluded.priority)` },
      });
  }

  async claim(limit: number): Promise<QueueItem[]> {
    // DELETE … WHERE name IN (SELECT … FOR UPDATE SKIP LOCKED) RETURNING: one statement,
    // and a second worker running at the same moment skips the rows this one took.
    const next = this.db
      .select({ name: refreshQueue.name })
      .from(refreshQueue)
      .orderBy(asc(refreshQueue.priority), asc(refreshQueue.enqueuedAt))
      .limit(limit)
      .for("update", { skipLocked: true });
    const rows = await this.db
      .delete(refreshQueue)
      .where(inArray(refreshQueue.name, next))
      .returning();
    return rows
      .map((row) => ({
        ...row,
        priority: row.priority as QueuePriority,
        enqueuedAt: row.enqueuedAt.toISOString(),
      }))
      .sort((a, b) => a.priority - b.priority || a.enqueuedAt.localeCompare(b.enqueuedAt));
  }

  async retry(item: QueueItem): Promise<void> {
    const row = { ...item, enqueuedAt: new Date(item.enqueuedAt), attempts: item.attempts + 1 };
    await this.db
      .insert(refreshQueue)
      .values(row)
      .onConflictDoUpdate({ target: refreshQueue.name, set: { attempts: row.attempts } });
  }

  async size(): Promise<number> {
    const [row] = await this.db.select({ value: count() }).from(refreshQueue);
    return row.value;
  }
}
