import { describe, expect, it } from "vitest";
import { evaluate, verdictFor } from "./evaluate";
import { daysAgo, NOW, signals } from "./fixtures";
import type { Finding, Tone } from "./types";

const finding = (tone: Tone): Finding => ({
  id: tone,
  category: "maintenance",
  tone,
  title: tone,
  detail: "",
});

describe("verdictFor", () => {
  it("avoids on any bad finding", () => {
    expect(verdictFor([finding("good"), finding("bad")])).toBe("avoid");
  });

  it("needs two warnings for caution", () => {
    expect(verdictFor([finding("warn")])).toBe("healthy");
    expect(verdictFor([finding("warn"), finding("warn")])).toBe("caution");
  });
});

describe("evaluate", () => {
  it("rates a well-kept package healthy", () => {
    expect(evaluate(signals(), NOW).verdict).toBe("healthy");
  });

  it("rates a deprecated package avoid and lists that first", () => {
    const health = evaluate(signals({ npm: { deprecated: "Gone" } }), NOW);
    expect(health.verdict).toBe("avoid");
    expect(health.findings[0].id).toBe("deprecated");
  });

  it("rates a drifting package caution", () => {
    const drifting = signals({
      npm: { latestPublishedAt: daysAgo(900), dependencyCount: 8 },
      github: { pushedAt: daysAgo(800) },
    });
    expect(evaluate(drifting, NOW).verdict).toBe("caution");
  });

  it("orders problems before strengths", () => {
    const tones = evaluate(signals({ npm: { license: "GPL-3.0" } }), NOW).findings.map(
      (f) => f.tone,
    );
    expect(tones.indexOf("warn")).toBeLessThan(tones.indexOf("good"));
  });

  it("is deterministic", () => {
    expect(evaluate(signals(), NOW)).toEqual(evaluate(signals(), NOW));
  });
});
