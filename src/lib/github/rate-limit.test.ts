import { describe, expect, it } from "vitest";
import { readRateLimit } from "./rate-limit";

describe("readRateLimit", () => {
  it("reads GitHub's headers", () => {
    const headers = new Headers({
      "x-ratelimit-remaining": "4321",
      "x-ratelimit-reset": "1796500800",
      "x-ratelimit-resource": "graphql",
    });
    expect(readRateLimit(headers)).toEqual({
      resource: "graphql",
      remaining: 4321,
      resetAt: "2026-12-05T20:00:00.000Z",
    });
  });

  it("ignores responses without them, and budgets we don't track", () => {
    expect(readRateLimit(new Headers())).toBeNull();
    const search = new Headers({
      "x-ratelimit-remaining": "29",
      "x-ratelimit-reset": "1796500800",
      "x-ratelimit-resource": "search",
    });
    expect(readRateLimit(search)).toBeNull();
  });
});
