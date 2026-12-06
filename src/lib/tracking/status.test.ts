import { describe, expect, it } from "vitest";
import type { RepoReport } from "@/lib/repo/load-repo-report";
import { packageStatus, repoStatus } from "./status";

describe("packageStatus", () => {
  it("passes failures through and names invalid ids", () => {
    expect(packageStatus("x", { status: "pending" })).toEqual({
      kind: "package",
      id: "x",
      status: "pending",
    });
    expect(packageStatus("X", { status: "invalid-name" }).status).toBe("invalid");
  });
});

describe("repoStatus", () => {
  it("counts verdicts, and notes what is flagged or behind a major", () => {
    const report = {
      manifest: { fullName: "Me/App", sha: "abc" },
      fetchedAt: "t",
      evaluatedAt: "t",
      packages: [
        {
          name: "a",
          kind: "prod",
          spec: "^1.0.0",
          state: "ready",
          latestVersion: "1.4.0",
          verdict: "avoid",
          concerns: [{ title: "Deprecated by its author" }],
          weeklyDownloads: 1,
        },
        {
          name: "b",
          kind: "prod",
          spec: "^2.0.0",
          state: "ready",
          latestVersion: "3.0.0",
          verdict: "healthy",
          concerns: [],
          weeklyDownloads: 1,
        },
        { name: "c", kind: "dev", state: "pending" },
        {
          name: "d",
          kind: "dev",
          spec: "^5.0.0",
          state: "ready",
          latestVersion: "5.1.0",
          verdict: "healthy",
          concerns: [],
          weeklyDownloads: 1,
        },
      ],
    } as unknown as RepoReport;
    expect(repoStatus("me/app", { status: "ok", report })).toEqual({
      kind: "repo",
      id: "me/app",
      status: "ok",
      fullName: "Me/App",
      sha: "abc",
      counts: { avoid: 1, caution: 0, healthy: 2 },
      pending: 1,
      verdicts: { a: "avoid", b: "healthy", d: "healthy" },
      notes: [
        {
          name: "a",
          kind: "prod",
          verdict: "avoid",
          concern: "Deprecated by its author",
          spec: "^1.0.0",
          latest: "1.4.0",
          behind: false,
        },
        {
          name: "b",
          kind: "prod",
          verdict: "healthy",
          concern: null,
          spec: "^2.0.0",
          latest: "3.0.0",
          behind: true,
        },
      ],
      lastChange: null,
      checkedAt: "t",
    });
  });
});
