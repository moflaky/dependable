import { beforeEach, describe, expect, it } from "vitest";
import { signals } from "@/lib/health/fixtures";
import { DrizzleStore } from "./drizzle-store";
import { MemoryStore, type ReportStore, type Snapshot } from "./store";
import { testDatabase } from "./test-database";

async function drizzleStore(): Promise<ReportStore> {
  return new DrizzleStore(await testDatabase());
}

const entry = (name: string, fetchedAt: string) => ({
  name,
  signals: signals(),
  verdict: "healthy" as const,
  fetchedAt,
});

const snapshot = (day: string, weeklyDownloads = 100): Snapshot => ({
  day,
  weeklyDownloads,
  stars: 10,
  openIssues: 2,
  verdict: "healthy",
});

// The same contract, run against the real SQL implementation and the in-memory double.
describe.each([
  ["DrizzleStore (PGlite)", drizzleStore],
  ["MemoryStore", async () => new MemoryStore()],
])("%s", (_label, create) => {
  let store: ReportStore;
  beforeEach(async () => {
    store = await create();
  });

  it("returns null for unknown packages", async () => {
    expect(await store.find("missing")).toBeNull();
  });

  it("round-trips a saved package", async () => {
    await store.save(entry("zod", "2026-12-01T00:00:00.000Z"), snapshot("2026-12-01"));
    expect(await store.find("zod")).toEqual(entry("zod", "2026-12-01T00:00:00.000Z"));
  });

  it("keeps one snapshot per day, overwriting same-day saves", async () => {
    await store.save(entry("zod", "2026-12-01T01:00:00.000Z"), snapshot("2026-12-01", 1));
    await store.save(entry("zod", "2026-12-01T09:00:00.000Z"), snapshot("2026-12-01", 2));
    await store.save(entry("zod", "2026-12-02T09:00:00.000Z"), snapshot("2026-12-02", 3));

    const history = await store.history("zod", 10);
    expect(history.map((s) => [s.day, s.weeklyDownloads])).toEqual([
      ["2026-12-01", 2],
      ["2026-12-02", 3],
    ]);
  });

  it("limits history to the most recent days", async () => {
    for (const day of ["2026-12-01", "2026-12-02", "2026-12-03"]) {
      await store.save(entry("zod", `${day}T00:00:00.000Z`), snapshot(day));
    }
    expect((await store.history("zod", 2)).map((s) => s.day)).toEqual(["2026-12-02", "2026-12-03"]);
  });

  it("lists recently checked packages newest first", async () => {
    await store.save(entry("a", "2026-12-01T00:00:00.000Z"), snapshot("2026-12-01"));
    await store.save(entry("b", "2026-12-03T00:00:00.000Z"), snapshot("2026-12-03"));
    await store.save(entry("c", "2026-12-02T00:00:00.000Z"), snapshot("2026-12-02"));
    expect((await store.recent(2)).map((r) => r.name)).toEqual(["b", "c"]);
  });

  it("finds many packages at once, skipping unknown ones", async () => {
    await store.save(entry("a", "2026-12-01T00:00:00.000Z"), snapshot("2026-12-01"));
    await store.save(entry("b", "2026-12-01T00:00:00.000Z"), snapshot("2026-12-01"));
    const found = await store.findMany(["a", "b", "missing"]);
    expect(found.map((p) => p.name).sort()).toEqual(["a", "b"]);
    expect(await store.findMany([])).toEqual([]);
  });

  it("reads fetch times alone, skipping unknown packages", async () => {
    await store.save(entry("a", "2026-12-01T00:00:00.000Z"), snapshot("2026-12-01"));
    await store.save(entry("b", "2026-12-02T00:00:00.000Z"), snapshot("2026-12-02"));
    const times = await store.fetchTimes(["a", "b", "missing"]);
    expect(times.sort((x, y) => x.name.localeCompare(y.name))).toStrictEqual([
      { name: "a", fetchedAt: "2026-12-01T00:00:00.000Z" },
      { name: "b", fetchedAt: "2026-12-02T00:00:00.000Z" },
    ]);
    expect(await store.fetchTimes([])).toEqual([]);
  });

  it("lists the stalest packages before a cutoff, oldest first", async () => {
    await store.save(entry("new", "2026-12-03T00:00:00.000Z"), snapshot("2026-12-03"));
    await store.save(entry("old", "2026-12-01T00:00:00.000Z"), snapshot("2026-12-01"));
    await store.save(entry("mid", "2026-12-02T00:00:00.000Z"), snapshot("2026-12-02"));
    expect(await store.stalest("2026-12-03T00:00:00.000Z", 5)).toEqual(["old", "mid"]);
    expect(await store.stalest("2026-12-03T00:00:00.000Z", 1)).toEqual(["old"]);
  });
});
