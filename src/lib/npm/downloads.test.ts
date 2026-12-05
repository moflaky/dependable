import { describe, expect, it } from "vitest";
import { fromBulk, toWeeklyTotals } from "./downloads";

describe("toWeeklyTotals", () => {
  it("sums complete weeks counted back from the latest day", () => {
    const daily = [100, ...Array(7).fill(1), ...Array(7).fill(2)];
    expect(toWeeklyTotals(daily)).toEqual([7, 14]);
  });

  it("returns nothing for less than a week of data", () => {
    expect(toWeeklyTotals([1, 2, 3])).toEqual([]);
  });
});

describe("fromBulk", () => {
  it("maps each package to weekly totals, skipping ones npm doesn't know", () => {
    const week = Array.from({ length: 7 }, (_, i) => ({ day: `2026-12-0${i + 1}`, downloads: 1 }));
    const result = fromBulk({ a: { downloads: week }, missing: null });
    expect([...result]).toEqual([["a", [7]]]);
  });
});
