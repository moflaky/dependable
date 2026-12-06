import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRepoStore } from "@/lib/db/repo-store";
import { MemoryStore } from "@/lib/db/store";
import { NOW, signals } from "@/lib/health/fixtures";
import { FRESH_FOR_MS } from "@/lib/report/load-report";
import type { RepoManifest } from "./fetch-manifest";
import {
  loadRepoReport,
  MANIFEST_FRESH_FOR_MS,
  type RepoReportDependencies,
} from "./load-repo-report";

const ref = { owner: "Me", repo: "App" };
const manifest: RepoManifest = {
  fullName: "me/app",
  url: "https://github.com/me/app",
  branch: "main",
  sha: "abc",
  manifests: 1,
  dependencies: [
    { name: "fine", kind: "prod" },
    { name: "old", kind: "prod" },
    { name: "unchecked", kind: "dev" },
    { name: "deprecated", kind: "dev" },
  ],
  omitted: 0,
};

const at = (ms: number) => new Date(NOW.getTime() + ms);

describe("loadRepoReport", () => {
  let reports: MemoryStore;
  let repos: MemoryRepoStore;
  let deps: RepoReportDependencies;
  let fetchManifest: ReturnType<typeof vi.fn<RepoReportDependencies["fetchManifest"]>>;
  let enqueue: ReturnType<typeof vi.fn<RepoReportDependencies["enqueue"]>>;
  let checkHead: ReturnType<typeof vi.fn<RepoReportDependencies["checkHead"]>>;

  const store = async (name: string, fetchedAt: Date, s = signals()) =>
    reports.save(
      { name, signals: s, verdict: "healthy", fetchedAt: fetchedAt.toISOString() },
      { day: "2026-12-05", weeklyDownloads: 1, stars: 1, openIssues: 1, verdict: "healthy" },
    );

  beforeEach(async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    reports = new MemoryStore();
    repos = new MemoryRepoStore();
    fetchManifest = vi.fn(async () => manifest);
    enqueue = vi.fn(async () => {});
    checkHead = vi.fn(async () => ({ status: "moved" as const }));
    deps = {
      repos,
      reports,
      fetchManifest,
      checkHead,
      admit: async () => true,
      enqueue,
      now: () => NOW,
    };
    await store("fine", NOW);
    await store("old", at(-FRESH_FOR_MS));
    await store("deprecated", NOW, signals({ npm: { deprecated: "Use something else" } }));
  });

  it("orders needs-attention first, then healthy, then pending", async () => {
    const result = await loadRepoReport(ref, deps);
    if (result.status !== "ok") throw new Error(result.status);
    expect(result.report.packages.map((p) => [p.name, p.state])).toEqual([
      ["deprecated", "ready"],
      ["fine", "ready"],
      ["old", "ready"],
      ["unchecked", "pending"],
    ]);
    const deprecated = result.report.packages[0];
    expect(deprecated.state === "ready" && deprecated.verdict).toBe("avoid");
    expect(deprecated.state === "ready" && deprecated.concerns[0].tone).toBe("bad");
  });

  it("queues missing and stale packages, never fetching them itself", async () => {
    await loadRepoReport(ref, deps);
    expect(enqueue).toHaveBeenCalledWith(["old", "unchecked"]);
  });

  it("stores the manifest and reuses it while fresh, keyed case-insensitively", async () => {
    await loadRepoReport(ref, deps);
    await loadRepoReport({ owner: "me", repo: "app" }, { ...deps, now: () => at(1000) });
    expect(fetchManifest).toHaveBeenCalledTimes(1);
    await loadRepoReport(ref, { ...deps, now: () => at(MANIFEST_FRESH_FOR_MS) });
    expect(fetchManifest).toHaveBeenCalledTimes(2);
  });

  it("is rate-limited when not admitted and nothing is stored", async () => {
    expect(await loadRepoReport(ref, { ...deps, admit: async () => false })).toEqual({
      status: "rate-limited",
    });
    expect(fetchManifest).not.toHaveBeenCalled();
  });

  it("serves a stale manifest when not admitted or when GitHub fails", async () => {
    await loadRepoReport(ref, deps);
    const later = () => at(MANIFEST_FRESH_FOR_MS);
    const denied = await loadRepoReport(ref, { ...deps, now: later, admit: async () => false });
    expect(denied.status).toBe("ok");
    fetchManifest.mockRejectedValueOnce(new Error("down"));
    expect((await loadRepoReport(ref, { ...deps, now: later })).status).toBe("ok");
  });

  it("reports missing repositories and outages", async () => {
    fetchManifest.mockResolvedValueOnce(null);
    expect(await loadRepoReport(ref, deps)).toEqual({ status: "not-found" });
    fetchManifest.mockRejectedValueOnce(new Error("down"));
    expect(await loadRepoReport(ref, deps)).toEqual({ status: "unavailable" });
  });

  describe("when the stored list is older than the freshness window", () => {
    const later = () => at(MANIFEST_FRESH_FOR_MS);

    it("keeps it without a full read when the repository hasn't moved", async () => {
      await loadRepoReport(ref, deps);
      checkHead.mockResolvedValueOnce({ status: "unchanged", etag: 'W/"new"' });
      const result = await loadRepoReport(ref, { ...deps, now: later });
      expect(fetchManifest).toHaveBeenCalledTimes(1);
      expect(result.status === "ok" && result.report.fetchedAt).toBe(later().toISOString());
      expect((await repos.find("me/app"))?.manifest.etag).toBe('W/"new"');
    });

    it("re-reads and records what changed when it has moved", async () => {
      await loadRepoReport(ref, deps);
      fetchManifest.mockResolvedValueOnce({
        ...manifest,
        sha: "def",
        dependencies: [...manifest.dependencies.slice(1), { name: "new", kind: "prod" }],
      });
      const result = await loadRepoReport(ref, { ...deps, now: later });
      if (result.status !== "ok") throw new Error(result.status);
      expect(result.report.manifest.lastChange).toMatchObject({
        fromSha: "abc",
        toSha: "def",
        changes: { added: [{ name: "new" }], removed: [{ name: "fine" }] },
      });
    });

    it("re-reads without a recorded change when only the commit moved", async () => {
      await loadRepoReport(ref, deps);
      fetchManifest.mockResolvedValueOnce({ ...manifest, sha: "def" });
      const result = await loadRepoReport(ref, { ...deps, now: later });
      expect(result.status === "ok" && result.report.manifest.lastChange).toBeUndefined();
    });
  });
});
