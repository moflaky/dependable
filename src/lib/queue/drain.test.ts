import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryQueueStore, QUEUE_PRIORITY } from "@/lib/db/queue-store";
import type { ReportResult } from "@/lib/report/load-report";
import { drainQueue, type DrainDependencies } from "./drain";

const T = "2026-12-05T10:00:00.000Z";
const ok = { status: "ok" } as ReportResult;

describe("drainQueue", () => {
  let queue: MemoryQueueStore;
  let deps: DrainDependencies;
  let time: number;

  beforeEach(() => {
    queue = new MemoryQueueStore();
    time = 0;
    deps = {
      queue,
      refresh: vi.fn(async () => ok),
      canSpend: async () => true,
      clock: () => time,
    };
  });

  it("refreshes everything queued, a batch at a time", async () => {
    await queue.enqueue(["a", "b", "c", "d", "e"], QUEUE_PRIORITY.repository, T);
    const summary = await drainQueue(deps, { concurrency: 2 });
    expect(summary).toMatchObject({ stoppedBy: "empty", refreshed: ["a", "b", "c", "d", "e"] });
    expect(await queue.size()).toBe(0);
  });

  it("stops when the budget runs low, leaving the rest queued", async () => {
    await queue.enqueue(["a", "b", "c"], QUEUE_PRIORITY.repository, T);
    let batches = 0;
    deps.canSpend = async () => batches++ < 1;
    const summary = await drainQueue(deps, { concurrency: 2 });
    expect(summary.stoppedBy).toBe("budget");
    expect(await queue.size()).toBe(1);
  });

  it("stops claiming at the deadline", async () => {
    await queue.enqueue(["a", "b", "c"], QUEUE_PRIORITY.repository, T);
    deps.refresh = async () => {
      time += 5_000;
      return ok;
    };
    const summary = await drainQueue(deps, { concurrency: 1, deadlineMs: 8_000 });
    expect(summary).toMatchObject({ stoppedBy: "deadline", refreshed: ["a", "b"] });
  });

  it("retries failures until they run out of attempts", async () => {
    await queue.enqueue(["flaky"], QUEUE_PRIORITY.visitor, T);
    deps.refresh = async () => ({ status: "unavailable" });
    const summary = await drainQueue(deps, { maxAttempts: 2 });
    expect(summary.retried).toEqual(["flaky"]);
    expect(summary.dropped).toEqual(["flaky"]);
  });

  it("drops packages npm doesn't have, and survives a thrown refresh", async () => {
    await queue.enqueue(["ghost", "boom"], QUEUE_PRIORITY.visitor, T);
    deps.refresh = async (name) => {
      if (name === "boom") throw new Error("boom");
      return { status: "not-found" };
    };
    const summary = await drainQueue(deps, { maxAttempts: 1 });
    expect(summary.dropped.sort()).toEqual(["boom", "ghost"]);
  });

  it("prepares each batch before refreshing it", async () => {
    await queue.enqueue(["a", "b", "c"], QUEUE_PRIORITY.repository, T);
    const prepared: string[][] = [];
    deps.prepare = async (names) => {
      prepared.push(names);
    };
    await drainQueue(deps, { concurrency: 2 });
    expect(prepared).toEqual([["a", "b"], ["c"]]);
  });
});
