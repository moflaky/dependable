import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryStore } from "@/lib/db/store";
import { NOW, signals } from "@/lib/health/fixtures";
import type { Signals } from "@/lib/health/types";
import { FRESH_FOR_MS, loadReport, needsRefresh, type ReportDependencies } from "./load-report";

const later = (ms: number) => new Date(NOW.getTime() + ms);

describe("loadReport", () => {
  let store: MemoryStore;
  let collect: ReturnType<typeof vi.fn<(name: string) => Promise<Signals | null>>>;
  let deps: (now?: Date) => ReportDependencies;

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    store = new MemoryStore();
    collect = vi.fn(async () => signals());
    deps = (now = NOW) => ({ store, collect, now: () => now });
  });

  it("rejects invalid names without touching upstream", async () => {
    expect(await loadReport("../etc", deps())).toEqual({ status: "invalid-name" });
    expect(collect).not.toHaveBeenCalled();
  });

  it("normalises the name before looking it up", async () => {
    const result = await loadReport("  Demo ", deps());
    expect(collect).toHaveBeenCalledWith("demo");
    expect(result.status === "ok" && result.report.name).toBe("demo");
  });

  it("fetches, evaluates, and stores on a miss", async () => {
    const result = await loadReport("demo", deps());
    expect(result.status === "ok" && result.report.evaluatedAt).toBe(NOW.toISOString());
    expect(await store.find("demo")).toMatchObject({ verdict: "healthy" });
    expect(await store.history("demo", 10)).toHaveLength(1);
  });

  it("serves fresh stored data without refetching", async () => {
    await loadReport("demo", deps());
    await loadReport("demo", deps(later(FRESH_FOR_MS - 1)));
    expect(collect).toHaveBeenCalledTimes(1);
  });

  it("refetches once stored data is stale", async () => {
    await loadReport("demo", deps());
    await loadReport("demo", deps(later(FRESH_FOR_MS)));
    expect(collect).toHaveBeenCalledTimes(2);
  });

  it("refetches sooner when asked for younger data", async () => {
    const hour = 60 * 60 * 1000;
    await loadReport("demo", deps());
    await loadReport("demo", deps(later(hour)), { freshForMs: hour + 1 });
    expect(collect).toHaveBeenCalledTimes(1);
    await loadReport("demo", deps(later(hour)), { freshForMs: hour });
    expect(collect).toHaveBeenCalledTimes(2);
  });

  it("falls back to stale data when upstream fails", async () => {
    await loadReport("demo", deps());
    collect.mockRejectedValueOnce(new Error("rate limited"));

    const result = await loadReport("demo", deps(later(FRESH_FOR_MS)));
    expect(result.status === "ok" && result.report.stale).toBe("unreachable");
  });

  it("reports unavailable when upstream fails and nothing is stored", async () => {
    collect.mockRejectedValueOnce(new Error("down"));
    expect(await loadReport("demo", deps())).toEqual({ status: "unavailable" });
  });

  it("reports not-found for packages the registry doesn't have", async () => {
    collect.mockResolvedValueOnce(null);
    expect(await loadReport("demo", deps())).toEqual({ status: "not-found" });
  });

  it("still works when the store is down", async () => {
    vi.spyOn(store, "find").mockRejectedValue(new Error("db down"));
    vi.spyOn(store, "save").mockRejectedValue(new Error("db down"));
    expect((await loadReport("demo", deps())).status).toBe("ok");
  });

  it("shares one upstream fetch between concurrent requests", async () => {
    await Promise.all([loadReport("demo", deps()), loadReport("demo", deps())]);
    expect(collect).toHaveBeenCalledTimes(1);
  });

  describe("without permission to refresh", () => {
    const storedOnly = { refresh: false };

    it("serves fresh stored data as usual", async () => {
      await loadReport("demo", deps());
      const result = await loadReport("demo", deps(), storedOnly);
      expect(result.status === "ok" && result.report.stale).toBe(false);
      expect(needsRefresh(result)).toBe(false);
    });

    it("serves stale data marked pending, without going upstream", async () => {
      await loadReport("demo", deps());
      const result = await loadReport("demo", deps(later(FRESH_FOR_MS)), storedOnly);
      expect(result.status === "ok" && result.report.stale).toBe("pending");
      expect(needsRefresh(result)).toBe(true);
      expect(collect).toHaveBeenCalledTimes(1);
    });

    it("reports pending when nothing is stored", async () => {
      const result = await loadReport("demo", deps(), storedOnly);
      expect(result).toEqual({ status: "pending" });
      expect(needsRefresh(result)).toBe(true);
      expect(collect).not.toHaveBeenCalled();
    });
  });
});
