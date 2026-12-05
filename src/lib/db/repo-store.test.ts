import { describe, expect, it } from "vitest";
import type { RepoManifest } from "@/lib/repo/fetch-manifest";
import { DrizzleRepoStore } from "./drizzle-repo-store";
import { MemoryRepoStore, type RepoStore } from "./repo-store";
import { testDatabase } from "./test-database";

const manifest = (sha: string): RepoManifest => ({
  fullName: "o/r",
  url: "https://github.com/o/r",
  branch: "main",
  sha,
  manifests: 1,
  dependencies: [{ name: "zod", kind: "prod" }],
  omitted: 0,
});

describe.each([
  ["DrizzleRepoStore (PGlite)", async () => new DrizzleRepoStore(await testDatabase())],
  ["MemoryRepoStore", async () => new MemoryRepoStore()],
])("%s", (_label, create: () => Promise<RepoStore>) => {
  it("round-trips and replaces a manifest", async () => {
    const store = await create();
    expect(await store.find("o/r")).toBeNull();
    await store.save({
      key: "o/r",
      manifest: manifest("a"),
      fetchedAt: "2026-12-05T00:00:00.000Z",
    });
    await store.save({
      key: "o/r",
      manifest: manifest("b"),
      fetchedAt: "2026-12-05T01:00:00.000Z",
    });
    expect(await store.find("o/r")).toEqual({
      key: "o/r",
      manifest: manifest("b"),
      fetchedAt: "2026-12-05T01:00:00.000Z",
    });
  });
});
