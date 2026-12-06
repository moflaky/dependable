import { describe, expect, it } from "vitest";
import type { Verdict } from "@/lib/health/types";
import { rollUp } from "./rollup";
import type { DependencyNote, TrackedStatus } from "./status";
import type { TrackedItem } from "./tracked";

const repo = (
  id: string,
  verdicts: Record<string, Verdict>,
  notes: DependencyNote[] = [],
  pending = 0,
): TrackedStatus => {
  const counts = { avoid: 0, caution: 0, healthy: 0 };
  for (const v of Object.values(verdicts)) counts[v] += 1;
  return {
    kind: "repo",
    id,
    status: "ok",
    fullName: id,
    sha: "abc",
    counts,
    pending,
    verdicts,
    notes,
    lastChange: null,
    checkedAt: "t",
  };
};

const note = (name: string, verdict: Verdict, extra: Partial<DependencyNote> = {}) => ({
  name,
  kind: "prod" as const,
  verdict,
  concern: verdict === "healthy" ? null : `${name} concern`,
  latest: "2.0.0",
  behind: false,
  ...extra,
});

const items = (...ids: [TrackedItem["kind"], string][]): TrackedItem[] =>
  ids.map(([kind, id]) => ({ kind, id, addedAt: "t" }));

const statuses = (...list: TrackedStatus[]) => new Map(list.map((s) => [`${s.kind}:${s.id}`, s]));

describe("rollUp", () => {
  it("counts each package once across repositories and tracked packages", () => {
    const result = rollUp(
      items(["repo", "a/one"], ["repo", "b/two"], ["package", "qs"]),
      statuses(
        repo("a/one", { qs: "caution", zod: "healthy" }, [note("qs", "caution")]),
        repo("b/two", { qs: "caution", request: "avoid" }, [
          note("qs", "caution"),
          note("request", "avoid"),
        ]),
        {
          kind: "package",
          id: "qs",
          status: "ok",
          verdict: "caution",
          concern: "qs concern",
          verdicts: { qs: "caution" },
        },
      ),
    );
    expect(result.total).toBe(3);
    expect(result.counts).toEqual({ avoid: 1, caution: 1, healthy: 1 });
    expect(result.repos.map((r) => r.id)).toEqual(["a/one", "b/two"]);
  });

  it("ranks Think twice first, then by how many repositories use it", () => {
    const result = rollUp(
      items(["repo", "a/one"], ["repo", "b/two"]),
      statuses(
        repo("a/one", { qs: "caution", left: "avoid", dev: "caution" }, [
          note("qs", "caution"),
          note("left", "avoid"),
          note("dev", "caution", { kind: "dev" }),
        ]),
        repo("b/two", { qs: "caution", dev: "caution" }, [
          note("qs", "caution"),
          note("dev", "caution", { kind: "dev" }),
        ]),
      ),
    );
    expect(result.fixFirst.map((e) => [e.name, e.repos.length])).toEqual([
      ["left", 1],
      ["qs", 2],
      ["dev", 2],
    ]);
  });

  it("lists dependencies behind a major, keeping a runtime use over a dev one", () => {
    const result = rollUp(
      items(["repo", "a/one"], ["repo", "b/two"]),
      statuses(
        repo("a/one", { chalk: "healthy" }, [
          note("chalk", "healthy", { kind: "dev", spec: "^4.0.0", latest: "5.4.0", behind: true }),
        ]),
        repo("b/two", { chalk: "healthy" }, [
          note("chalk", "healthy", { spec: "^4.1.0", latest: "5.4.0", behind: true }),
        ]),
      ),
    );
    expect(result.fixFirst).toEqual([]);
    expect(result.behind).toEqual([
      {
        name: "chalk",
        verdict: "healthy",
        concern: null,
        kind: "prod",
        repos: ["a/one", "b/two"],
        spec: "^4.0.0",
        latest: "5.4.0",
      },
    ]);
  });

  it("sums pending work and skips anything without a status yet", () => {
    const result = rollUp(
      items(["repo", "a/one"], ["repo", "c/three"]),
      statuses(repo("a/one", { zod: "healthy" }, [], 4)),
    );
    expect(result.pending).toBe(4);
    expect(result.total).toBe(1);
  });

  it("collects what moved since the last visit", () => {
    const tracked: TrackedItem[] = [
      {
        kind: "repo",
        id: "a/one",
        addedAt: "t",
        seen: { at: "t", verdicts: { qs: "healthy", left: "avoid" }, sha: "abc" },
      },
    ];
    const result = rollUp(
      tracked,
      statuses(repo("a/one", { qs: "caution", left: "healthy" }, [note("qs", "caution")])),
    );
    expect(result.worse).toEqual(["qs"]);
    expect(result.better).toEqual(["left"]);
  });
});
