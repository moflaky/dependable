/** Lower runs first. */
export const QUEUE_PRIORITY = { visitor: 0, repository: 1, prewarm: 2 } as const;
export type QueuePriority = (typeof QUEUE_PRIORITY)[keyof typeof QUEUE_PRIORITY];

export interface QueueItem {
  name: string;
  priority: QueuePriority;
  enqueuedAt: string;
  attempts: number;
}

/** A deduplicated work queue of package names to refresh. */
export interface QueueStore {
  /** Adds names not already queued; an already-queued name keeps its more urgent priority. */
  enqueue(names: string[], priority: QueuePriority, now: string): Promise<void>;
  /**
   * Removes and returns up to `limit` items, most urgent first. Concurrent workers never
   * claim the same item. A worker that fails puts the item back with `retry`.
   */
  claim(limit: number): Promise<QueueItem[]>;
  retry(item: QueueItem): Promise<void>;
  size(): Promise<number>;
}

const byUrgency = (a: QueueItem, b: QueueItem) =>
  a.priority - b.priority || a.enqueuedAt.localeCompare(b.enqueuedAt);

export class MemoryQueueStore implements QueueStore {
  private readonly items = new Map<string, QueueItem>();

  async enqueue(names: string[], priority: QueuePriority, now: string) {
    for (const name of names) {
      const existing = this.items.get(name);
      this.items.set(
        name,
        existing
          ? { ...existing, priority: Math.min(existing.priority, priority) as QueuePriority }
          : { name, priority, enqueuedAt: now, attempts: 0 },
      );
    }
  }

  async claim(limit: number) {
    const claimed = [...this.items.values()].sort(byUrgency).slice(0, limit);
    for (const item of claimed) this.items.delete(item.name);
    return claimed;
  }

  async retry(item: QueueItem) {
    this.items.set(item.name, { ...item, attempts: item.attempts + 1 });
  }

  async size() {
    return this.items.size;
  }
}
