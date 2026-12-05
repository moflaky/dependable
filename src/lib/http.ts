/**
 * One place that talks to the network. Every upstream client goes through
 * `fetchJson`, so timeouts, the user agent, and error shapes stay consistent.
 */

const DEFAULT_TIMEOUT_MS = 8_000;
const USER_AGENT = "dependable/0.1 (package health checker)";

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly url: string,
  ) {
    super(`HTTP ${status} from ${new URL(url).host}`);
    this.name = "HttpError";
  }
}

export interface FetchJsonOptions {
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  body?: unknown;
  timeoutMs?: number;
  /** Sees every response's headers, including failed ones (e.g. to read rate-limit headers). */
  onHeaders?: (headers: Headers) => void;
}

async function request(url: string, options: FetchJsonOptions): Promise<Response> {
  const { method = "GET", headers = {}, body, timeoutMs = DEFAULT_TIMEOUT_MS, onHeaders } = options;

  const response = await fetch(url, {
    method,
    headers: {
      accept: "application/json",
      "user-agent": USER_AGENT,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
    // Our own Postgres layer is the durable cache; don't double-cache in the fetch layer.
    cache: "no-store",
  });

  onHeaders?.(response.headers);
  if (!response.ok) throw new HttpError(response.status, url);
  return response;
}

export async function fetchJson<T>(url: string, options: FetchJsonOptions = {}): Promise<T> {
  return (await (await request(url, options)).json()) as T;
}

/** Plain text (e.g. a raw file from GitHub), with a 404 as `null`. */
export async function fetchTextOrNull(
  url: string,
  options: FetchJsonOptions = {},
): Promise<string | null> {
  try {
    return await (
      await request(url, { ...options, headers: { accept: "*/*", ...options.headers } })
    ).text();
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) return null;
    throw error;
  }
}

/** `fetchJson`, but a 404 becomes `null` instead of an error. */
export async function fetchJsonOrNull<T>(
  url: string,
  options?: FetchJsonOptions,
): Promise<T | null> {
  try {
    return await fetchJson<T>(url, options);
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) return null;
    throw error;
  }
}
