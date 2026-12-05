import { describe, expect, it } from "vitest";
import { DrizzleGuardStore } from "./drizzle-guard-store";
import { MemoryGuardStore, type GuardStore } from "./guard-store";
import { testDatabase } from "./test-database";

const WINDOW = "2026-12-05T10:00:00.000Z";
const NEXT_WINDOW = "2026-12-05T10:10:00.000Z";

describe.each([
  ["DrizzleGuardStore (PGlite)", async () => new DrizzleGuardStore(await testDatabase())],
  ["MemoryGuardStore", async () => new MemoryGuardStore()],
])("%s", (_label, create: () => Promise<GuardStore>) => {
  it("counts hits per key and window", async () => {
    const store = await create();
    expect(await store.hit("a", WINDOW)).toBe(1);
    expect(await store.hit("a", WINDOW)).toBe(2);
    expect(await store.hit("b", WINDOW)).toBe(1);
    expect(await store.hit("a", NEXT_WINDOW)).toBe(1);
  });

  it("prunes old windows", async () => {
    const store = await create();
    await store.hit("a", WINDOW);
    await store.hit("a", NEXT_WINDOW);
    await store.prune(NEXT_WINDOW);
    expect(await store.hit("a", WINDOW)).toBe(1);
    expect(await store.hit("a", NEXT_WINDOW)).toBe(2);
  });

  it("keeps the latest budget per resource", async () => {
    const store = await create();
    expect(await store.budget("graphql")).toBeNull();
    await store.recordBudget({ resource: "graphql", remaining: 4000, resetAt: WINDOW });
    await store.recordBudget({ resource: "graphql", remaining: 3999, resetAt: WINDOW });
    await store.recordBudget({ resource: "core", remaining: 10, resetAt: NEXT_WINDOW });
    expect(await store.budget("graphql")).toEqual({
      resource: "graphql",
      remaining: 3999,
      resetAt: WINDOW,
    });
  });
});
