import { describe, expect, it } from "vitest";
import { daysAgo, NOW, signals } from "./fixtures";
import * as rules from "./rules";
import type { Rule, Signals } from "./types";

const run = (rule: Rule, s: Signals) => rule({ signals: s, now: NOW });
const toneOf = (rule: Rule, s: Signals) => run(rule, s)?.tone ?? null;

describe("deprecation", () => {
  it("is bad with the author's message", () => {
    const finding = run(rules.deprecation, signals({ npm: { deprecated: "Use fetch instead" } }));
    expect(finding).toMatchObject({ tone: "bad", detail: "Use fetch instead" });
  });

  it("says nothing otherwise", () => {
    expect(run(rules.deprecation, signals())).toBeNull();
  });
});

describe("archived", () => {
  it("flags archived repositories", () => {
    expect(toneOf(rules.archived, signals({ github: { archived: true } }))).toBe("bad");
    expect(toneOf(rules.archived, signals({ github: null }))).toBeNull();
  });
});

describe("advisories", () => {
  const advisory = (severity: "high" | "moderate") => ({
    id: "GHSA-1",
    summary: "Bad thing",
    severity,
    url: "https://github.com/advisories/GHSA-1",
  });

  it("is good when there are none", () => {
    expect(toneOf(rules.advisories, signals())).toBe("good");
  });

  it("warns on moderate and fails on high severity", () => {
    expect(toneOf(rules.advisories, signals({ advisories: [advisory("moderate")] }))).toBe("warn");
    expect(toneOf(rules.advisories, signals({ advisories: [advisory("high")] }))).toBe("bad");
  });
});

describe("releaseRecency", () => {
  const at = (days: number, extra: Parameters<typeof signals>[0] = {}) =>
    signals({ ...extra, npm: { latestPublishedAt: daysAgo(days), ...extra.npm } });

  it("grades by age of the latest release", () => {
    expect(toneOf(rules.releaseRecency, at(30))).toBe("good");
    expect(toneOf(rules.releaseRecency, at(400))).toBe("neutral");
    expect(toneOf(rules.releaseRecency, at(1000, { npm: { dependencyCount: 10 } }))).toBe("warn");
  });

  it("treats an old, popular, dependency-light package as finished", () => {
    const finding = run(rules.releaseRecency, at(1500, { npm: { dependencyCount: 0 } }));
    expect(finding).toMatchObject({ tone: "neutral", title: "Quiet, but likely finished" });
  });

  it("does not call an unpopular package finished", () => {
    const quiet = at(1500, { npm: { dependencyCount: 0 }, downloads: Array(52).fill(10) });
    expect(toneOf(rules.releaseRecency, quiet)).toBe("warn");
  });
});

describe("repoActivity", () => {
  it("grades by last push", () => {
    expect(toneOf(rules.repoActivity, signals())).toBe("good");
    expect(toneOf(rules.repoActivity, signals({ github: { pushedAt: daysAgo(200) } }))).toBe(
      "neutral",
    );
    const stale = signals({ github: { pushedAt: daysAgo(800) }, npm: { dependencyCount: 10 } });
    expect(toneOf(rules.repoActivity, stale)).toBe("warn");
  });

  it("leaves archived repos to the archived rule", () => {
    expect(run(rules.repoActivity, signals({ github: { archived: true } }))).toBeNull();
  });
});

describe("issueFlow", () => {
  const flow = (opened: number, closed: number) =>
    signals({ github: { issuesOpened90d: opened, issuesClosed90d: closed } });

  it("grades the close ratio", () => {
    expect(toneOf(rules.issueFlow, flow(10, 9))).toBe("good");
    expect(toneOf(rules.issueFlow, flow(10, 5))).toBe("neutral");
    expect(toneOf(rules.issueFlow, flow(20, 2))).toBe("warn");
  });

  it("needs enough issues to judge, and GraphQL data", () => {
    expect(run(rules.issueFlow, flow(2, 0))).toBeNull();
    expect(run(rules.issueFlow, signals({ github: { issuesOpened90d: null } }))).toBeNull();
  });
});

describe("busFactor", () => {
  const team = (recentAuthors: number, topAuthorShare: number) =>
    signals({ github: { recentAuthors, topAuthorShare } });

  it("warns when one person does nearly everything", () => {
    expect(toneOf(rules.busFactor, team(3, 0.9))).toBe("warn");
  });

  it("praises spread-out maintenance", () => {
    expect(toneOf(rules.busFactor, team(8, 0.3))).toBe("good");
    expect(toneOf(rules.busFactor, team(2, 0.6))).toBe("neutral");
  });
});

describe("adoption", () => {
  const ramp = (from: number, to: number) => [...Array(40).fill(from), ...Array(12).fill(to)];

  it("reports falling and growing usage", () => {
    expect(run(rules.adoption, signals({ downloads: ramp(1000, 500) }))?.title).toBe(
      "Usage is falling",
    );
    expect(run(rules.adoption, signals({ downloads: ramp(1000, 2000) }))?.title).toBe(
      "Usage is growing",
    );
  });

  it("falls back to volume when flat", () => {
    expect(run(rules.adoption, signals())?.title).toBe("Widely used");
    expect(run(rules.adoption, signals({ downloads: Array(52).fill(50) }))?.title).toBe(
      "Little usage",
    );
  });
});

describe("downloadTrend", () => {
  it("needs two full windows", () => {
    expect(rules.downloadTrend([1, 2, 3])).toBeNull();
    expect(rules.downloadTrend([...Array(12).fill(100), ...Array(12).fill(150)])).toBeCloseTo(0.5);
  });
});

describe("license", () => {
  const withLicense = (license: string | null) => signals({ npm: { license } });

  it.each([
    ["MIT", "good"],
    ["Apache-2.0", "good"],
    ["GPL-3.0", "warn"],
    ["SEE LICENSE IN LICENSE.md", "neutral"],
    [null, "bad"],
  ])("%s → %s", (license, tone) => expect(toneOf(rules.license, withLicense(license))).toBe(tone));
});

describe("typescript", () => {
  it("prefers bundled types, then DefinitelyTyped", () => {
    expect(toneOf(rules.typescript, signals())).toBe("good");
    const dt = run(
      rules.typescript,
      signals({ npm: { bundlesTypes: false }, definitelyTyped: true }),
    );
    expect(dt?.detail).toContain("@types/demo");
    expect(run(rules.typescript, signals({ npm: { bundlesTypes: false } }))?.title).toBe(
      "No TypeScript types",
    );
  });
});

describe("dependencies and provenance", () => {
  it("praises zero dependencies and warns on heavy trees", () => {
    expect(toneOf(rules.dependencies, signals({ npm: { dependencyCount: 0 } }))).toBe("good");
    expect(toneOf(rules.dependencies, signals({ npm: { dependencyCount: 30 } }))).toBe("warn");
    expect(run(rules.dependencies, signals())).toBeNull();
  });

  it("notes provenance only when present", () => {
    expect(toneOf(rules.provenance, signals({ npm: { hasProvenance: true } }))).toBe("good");
    expect(run(rules.provenance, signals())).toBeNull();
  });
});
