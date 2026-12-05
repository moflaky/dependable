import { describe, expect, it } from "vitest";
import { clientKey } from "./client-key";

describe("clientKey", () => {
  it("prefers Netlify's client IP header and never returns the raw address", () => {
    const key = clientKey(
      new Headers({ "x-nf-client-connection-ip": "203.0.113.9", "x-forwarded-for": "1.1.1.1" }),
    );
    expect(key).toBe(clientKey(new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" })));
    expect(key).not.toContain("203");
    expect(key).toHaveLength(16);
  });

  it("buckets visitors without an address together", () => {
    expect(clientKey(new Headers())).toBe(clientKey(new Headers()));
  });
});
