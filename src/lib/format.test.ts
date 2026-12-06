import { describe, expect, it } from "vitest";
import { formatAge, formatBytes, formatCompact, formatPercent, formatRecency } from "./format";

const now = new Date("2026-12-05T12:00:00Z");

describe("formatAge", () => {
  it.each([
    ["2026-12-05T08:00:00Z", "today"],
    ["2026-12-04T12:00:00Z", "1 day ago"],
    ["2026-11-20T12:00:00Z", "15 days ago"],
    ["2026-09-01T12:00:00Z", "3 months ago"],
    ["2025-12-01T12:00:00Z", "1 year ago"],
    ["2019-01-01T12:00:00Z", "7 years ago"],
  ])("%s → %s", (from, expected) => expect(formatAge(from, now)).toBe(expected));
});

describe("formatRecency", () => {
  it.each([
    ["2026-12-05T11:59:30Z", "just now"],
    ["2026-12-05T11:48:00Z", "12 minutes ago"],
    ["2026-12-05T09:00:00Z", "3 hours ago"],
    ["2026-12-03T12:00:00Z", "2 days ago"],
  ])("%s → %s", (from, expected) => expect(formatRecency(from, now)).toBe(expected));
});

describe("number formatting", () => {
  it("formats compact counts, percents, and sizes", () => {
    expect(formatCompact(451_856_235)).toBe("451.9M");
    expect(formatPercent(0.856)).toBe("86%");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(6_148_944)).toBe("6.1 MB");
    expect(formatBytes(48_000)).toBe("48 kB");
  });
});
