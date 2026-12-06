import { describe, expect, it } from "vitest";
import { HISTORY_DAYS, needsALook, parseHistory, recordSnapshot, type Snapshot } from "./history";

const snap = (day: string, avoid = 0, caution = 0, healthy = 0): Snapshot => ({
  day,
  avoid,
  caution,
  healthy,
});

describe("parseHistory", () => {
  it("keeps valid days, oldest first, and drops anything malformed", () => {
    const raw = JSON.stringify([
      snap("2026-12-03", 1, 2, 3),
      { day: "yesterday", avoid: 1, caution: 1, healthy: 1 },
      { day: "2026-12-02", avoid: -1, caution: 0, healthy: 0 },
      snap("2026-12-01", 0, 1, 9),
      "nope",
    ]);
    expect(parseHistory(raw)).toEqual([snap("2026-12-01", 0, 1, 9), snap("2026-12-03", 1, 2, 3)]);
  });

  it("returns nothing for missing or broken storage", () => {
    expect(parseHistory(null)).toEqual([]);
    expect(parseHistory("{")).toEqual([]);
    expect(parseHistory('{"day":1}')).toEqual([]);
  });
});

describe("recordSnapshot", () => {
  const now = new Date("2026-12-05T12:00:00Z");

  it("replaces today's entry instead of adding a second one", () => {
    const history = [snap("2026-12-04", 1, 1, 1), snap("2026-12-05", 5, 5, 5)];
    expect(recordSnapshot(history, { avoid: 2, caution: 0, healthy: 8 }, now)).toEqual([
      snap("2026-12-04", 1, 1, 1),
      snap("2026-12-05", 2, 0, 8),
    ]);
  });

  it("keeps a rolling month", () => {
    const history = Array.from({ length: 40 }, (_, i) =>
      snap(new Date(now.getTime() - (40 - i) * 86_400_000).toISOString().slice(0, 10)),
    );
    const next = recordSnapshot(history, { avoid: 0, caution: 0, healthy: 1 }, now);
    expect(next).toHaveLength(HISTORY_DAYS);
    expect(next.at(-1)?.day).toBe("2026-12-05");
    expect(next[0].day).toBe("2026-11-06");
  });
});

it("needsALook adds up the flagged verdicts per day", () => {
  expect(needsALook([snap("2026-12-01", 1, 2, 9), snap("2026-12-02", 0, 1, 9)])).toEqual([3, 1]);
});
