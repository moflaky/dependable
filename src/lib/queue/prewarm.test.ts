import { describe, expect, it } from "vitest";
import { NOW, signals } from "@/lib/health/fixtures";
import { FRESH_FOR_MS } from "@/lib/report/load-report";
import { pickPrewarm, REFRESH_AFTER_MS } from "./prewarm";

const stored = (name: string, ageMs: number) => ({
  name,
  signals: signals(),
  verdict: "healthy" as const,
  fetchedAt: new Date(NOW.getTime() - ageMs).toISOString(),
});

describe("pickPrewarm", () => {
  it("takes missing and stale popular packages, then the stalest, without repeats", () => {
    const picked = pickPrewarm({
      popular: ["fresh", "stale", "missing"],
      stored: [stored("fresh", 1_000), stored("stale", FRESH_FOR_MS + 1)],
      stalest: ["stale", "forgotten"],
      now: NOW,
      limit: 10,
    });
    expect(picked).toEqual(["stale", "missing", "forgotten"]);
  });

  it("takes popular packages that would go stale before the next run", () => {
    const picked = pickPrewarm({
      popular: ["lasts", "expiring"],
      stored: [stored("lasts", REFRESH_AFTER_MS - 1), stored("expiring", REFRESH_AFTER_MS)],
      stalest: [],
      now: NOW,
      limit: 10,
    });
    expect(picked).toEqual(["expiring"]);
  });

  it("respects the limit", () => {
    const picked = pickPrewarm({
      popular: ["a", "b", "c"],
      stored: [],
      stalest: [],
      now: NOW,
      limit: 2,
    });
    expect(picked).toEqual(["a", "b"]);
  });
});
