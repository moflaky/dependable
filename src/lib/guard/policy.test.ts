import { describe, expect, it } from "vitest";
import type { RateLimitReading } from "@/lib/github/rate-limit";
import { chooseGitHubApi, hasBudget, RESERVE, windowStart } from "./policy";

const now = new Date("2026-12-05T10:07:30.000Z");
const later = "2026-12-05T11:00:00.000Z";
const earlier = "2026-12-05T10:00:00.000Z";
const reading = (remaining: number, resetAt = later): RateLimitReading => ({
  resource: "graphql",
  remaining,
  resetAt,
});

describe("windowStart", () => {
  it("rounds down to the window", () => {
    expect(windowStart(now)).toBe("2026-12-05T10:00:00.000Z");
    expect(windowStart(now, 60_000)).toBe("2026-12-05T10:07:00.000Z");
  });
});

describe("hasBudget", () => {
  it("assumes a budget we haven't seen is full", () => {
    expect(hasBudget(null, "background", now)).toBe(true);
  });

  it("keeps a larger reserve for background work than for people", () => {
    const middle = reading(RESERVE.interactive + 1);
    expect(hasBudget(middle, "interactive", now)).toBe(true);
    expect(hasBudget(middle, "background", now)).toBe(false);
  });

  it("stops at the reserve", () => {
    expect(hasBudget(reading(RESERVE.interactive), "interactive", now)).toBe(false);
  });

  it("ignores a spent budget once its reset time has passed", () => {
    expect(hasBudget(reading(0, earlier), "interactive", now)).toBe(true);
  });
});

describe("chooseGitHubApi", () => {
  const spent = reading(0);

  it("prefers GraphQL, then REST, then nothing", () => {
    expect(chooseGitHubApi({ graphql: null, core: null }, "interactive", now)).toBe("graphql");
    expect(chooseGitHubApi({ graphql: spent, core: null }, "interactive", now)).toBe("rest");
    expect(chooseGitHubApi({ graphql: spent, core: spent }, "interactive", now)).toBeNull();
  });
});
