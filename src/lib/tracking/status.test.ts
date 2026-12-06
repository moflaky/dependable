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
  it("counts verdicts and pending packages", () => {
    const report = {
      manifest: { fullName: "Me/App", sha: "abc" },
      fetchedAt: "t",
      evaluatedAt: "t",
      packages: [
        {
          name: "a",
          kind: "prod",
          state: "ready",
          verdict: "avoid",
          concerns: [],
          weeklyDownloads: 1,
        },
        {
          name: "b",
          kind: "prod",
          state: "ready",
          verdict: "healthy",
          concerns: [],
          weeklyDownloads: 1,
        },
        { name: "c", kind: "dev", state: "pending" },
      ],
    } as unknown as RepoReport;
    expect(repoStatus("me/app", { status: "ok", report })).toEqual({
      kind: "repo",
      id: "me/app",
      status: "ok",
      fullName: "Me/App",
      sha: "abc",
      counts: { avoid: 1, caution: 0, healthy: 1 },
      pending: 1,
      verdicts: { a: "avoid", b: "healthy" },
      lastChange: null,
      checkedAt: "t",
    });
  });
});
