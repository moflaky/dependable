/** GitHub counts REST ("core") and GraphQL requests against separate hourly budgets. */
export type GitHubResource = "core" | "graphql";

export interface RateLimitReading {
  resource: GitHubResource;
  remaining: number;
  resetAt: string;
}

/** Reads GitHub's `x-ratelimit-*` headers. Null when they're absent (e.g. a CDN error page). */
export function readRateLimit(headers: Headers): RateLimitReading | null {
  const remaining = headers.get("x-ratelimit-remaining");
  const reset = headers.get("x-ratelimit-reset");
  const resource = headers.get("x-ratelimit-resource");
  if (remaining === null || reset === null) return null;
  if (resource !== "core" && resource !== "graphql") return null;

  return {
    resource,
    remaining: Number(remaining),
    resetAt: new Date(Number(reset) * 1000).toISOString(),
  };
}
