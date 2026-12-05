import { createHash } from "node:crypto";

type HeaderReader = Pick<Headers, "get">;

/**
 * Identifies a visitor for rate limiting without storing their IP address: a truncated
 * hash is enough to count requests and useless for anything else.
 *
 * Netlify sets `x-nf-client-connection-ip` itself, so it can't be spoofed by the client.
 * `x-forwarded-for` covers other hosts and local development.
 */
export function clientKey(headers: HeaderReader): string {
  const ip =
    headers.get("x-nf-client-connection-ip") ??
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  return createHash("sha256").update(ip).digest("hex").slice(0, 16);
}
