import { describe, expect, it } from "vitest";
import { behindLatest, highestLine } from "./range";

describe("highestLine", () => {
  it.each([
    ["^3.22.0", { major: 3, minor: null }],
    ["~2.3.1", { major: 2, minor: null }],
    ["1.x", { major: 1, minor: null }],
    ["4", { major: 4, minor: null }],
    ["=5.0.0", { major: 5, minor: null }],
    ["^0.2.3", { major: 0, minor: 2 }],
    ["~0.4", { major: 0, minor: 4 }],
    ["^0", { major: 0, minor: null }],
    [">=1.2.0 <3.0.0", { major: 2, minor: null }],
    [">= 1 < 3.1", { major: 3, minor: null }],
    ["1.0.0 - 2.9.0", { major: 2, minor: null }],
    ["^1 || ^2", { major: 2, minor: null }],
    ["^3, ^3.1", { major: 3, minor: null }],
    ["<0.3.0", { major: 0, minor: 2 }],
  ])("%s", (range, line) => {
    expect(highestLine(range)).toEqual(line);
  });

  it.each(["*", "x", "", "latest", ">=2", "^1 || >=3", "github:a/b", "next"])(
    "%s has no readable upper bound",
    (range) => {
      expect(highestLine(range)).toBeNull();
    },
  );
});

describe("behindLatest", () => {
  it("flags a range stuck on an older major", () => {
    expect(behindLatest("^2.3.0", "3.1.0")).toBe(true);
    expect(behindLatest("~4.17.21", "5.0.0")).toBe(true);
  });

  it("doesn't flag a range that can install the latest", () => {
    expect(behindLatest("^3.0.0", "3.9.2")).toBe(false);
    expect(behindLatest("^1 || ^2", "2.0.0")).toBe(false);
    expect(behindLatest(">=1", "9.0.0")).toBe(false);
  });

  it("treats each 0.minor line as its own major", () => {
    expect(behindLatest("^0.2.0", "0.3.0")).toBe(true);
    expect(behindLatest("^0.3.1", "0.3.9")).toBe(false);
    expect(behindLatest("^0.9.0", "1.0.0")).toBe(true);
  });

  it("never guesses when it can't read either side", () => {
    expect(behindLatest("latest", "3.0.0")).toBe(false);
    expect(behindLatest("^1.0.0", "not-a-version")).toBe(false);
  });

  it("ignores prerelease tags on the latest version's line", () => {
    expect(behindLatest("^5.0.0", "5.1.0-beta.1")).toBe(false);
  });
});
