import { describe, expect, it } from "vitest";
import { toWeeklyTotals } from "./downloads";

describe("toWeeklyTotals", () => {
  it("sums complete weeks counted back from the latest day", () => {
    const daily = [100, ...Array(7).fill(1), ...Array(7).fill(2)];
    expect(toWeeklyTotals(daily)).toEqual([7, 14]);
  });

  it("returns nothing for less than a week of data", () => {
    expect(toWeeklyTotals([1, 2, 3])).toEqual([]);
  });
});
