import { describe, expect, it } from "vitest";
import { countInWindow } from "./issue-window";

const now = new Date("2026-12-05T00:00:00Z");
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();

describe("countInWindow", () => {
  it("is exact when the page isn't full", () => {
    const dates = [daysAgo(1), daysAgo(50), daysAgo(200)];
    expect(countInWindow(dates, dates, now)).toEqual({ count: 2, estimated: false });
  });

  it("is exact when a full page reaches past the window", () => {
    const dates = [daysAgo(1), daysAgo(10), daysAgo(120)];
    expect(countInWindow(dates, dates, now, 3)).toEqual({ count: 2, estimated: false });
  });

  it("extrapolates when a busy repo fills the page inside the window", () => {
    // 3 events in the last 30 days on a page of 3: about 9 over 90 days.
    const dates = [daysAgo(5), daysAgo(15), daysAgo(30)];
    expect(countInWindow(dates, dates, now, 3)).toEqual({ count: 9, estimated: true });
  });

  it("counts by event date but measures coverage by the ordering field", () => {
    // Closed issues ordered by last update: one closed long ago but updated recently.
    const closedAt = [daysAgo(2), daysAgo(400), null];
    const updatedAt = [daysAgo(1), daysAgo(3), daysAgo(200)];
    expect(countInWindow(closedAt, updatedAt, now, 3)).toEqual({ count: 1, estimated: false });
  });
});
