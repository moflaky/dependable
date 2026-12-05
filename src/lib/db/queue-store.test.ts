import { describe, expect, it } from "vitest";
import { DrizzleQueueStore } from "./drizzle-queue-store";
import { MemoryQueueStore, QUEUE_PRIORITY, type QueueStore } from "./queue-store";
import { testDatabase } from "./test-database";

const T1 = "2026-12-05T10:00:00.000Z";
const T2 = "2026-12-05T10:01:00.000Z";
const { visitor, repository, prewarm } = QUEUE_PRIORITY;

describe.each([
  ["DrizzleQueueStore (PGlite)", async () => new DrizzleQueueStore(await testDatabase())],
  ["MemoryQueueStore", async () => new MemoryQueueStore()],
])("%s", (_label, create: () => Promise<QueueStore>) => {
  it("claims the most urgent items first, oldest first within a priority", async () => {
    const queue = await create();
    await queue.enqueue(["warm"], prewarm, T1);
    await queue.enqueue(["repo-b"], repository, T2);
    await queue.enqueue(["repo-a"], repository, T1);
    await queue.enqueue(["person"], visitor, T2);

    expect((await queue.claim(3)).map((i) => i.name)).toEqual(["person", "repo-a", "repo-b"]);
    expect(await queue.size()).toBe(1);
  });

  it("keeps one row per name, upgrading its priority", async () => {
    const queue = await create();
    await queue.enqueue(["zod"], prewarm, T1);
    await queue.enqueue(["zod", "zod"], visitor, T2);
    await queue.enqueue(["zod"], repository, T2);

    expect(await queue.size()).toBe(1);
    expect(await queue.claim(5)).toEqual([
      { name: "zod", priority: visitor, enqueuedAt: T1, attempts: 0 },
    ]);
  });

  it("never hands the same item out twice", async () => {
    const queue = await create();
    await queue.enqueue(["a", "b", "c"], repository, T1);
    const [first, second] = await Promise.all([queue.claim(2), queue.claim(2)]);
    const names = [...first, ...second].map((i) => i.name).sort();
    expect(names).toEqual(["a", "b", "c"]);
  });

  it("puts failed items back with one more attempt", async () => {
    const queue = await create();
    await queue.enqueue(["flaky"], visitor, T1);
    const [item] = await queue.claim(1);
    await queue.retry(item);
    expect(await queue.claim(1)).toEqual([{ ...item, attempts: 1 }]);
  });
});
