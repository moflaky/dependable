import type { Verdict } from "@/lib/health/types";
import { isValidPackageName } from "@/lib/npm/package-name";

/**
 * The tracked list. It lives in the visitor's browser, never on the server: no account,
 * no email, nothing that says who tracks what. Pure, so it's tested without a browser.
 */

export const MAX_TRACKED = 25;
export const STORAGE_KEY = "dependable:tracked:v1";

export type TrackedKind = "package" | "repo";

/** What the visitor saw last time, so the dashboard can say what changed since. */
export interface Seen {
  at: string;
  /** Package: its own verdict. Repository: every dependency's verdict. */
  verdicts: Record<string, Verdict>;
  /** Repository only: the commit its dependencies were read at. */
  sha?: string;
}

export interface TrackedItem {
  kind: TrackedKind;
  /** A package name, or `owner/repo`. */
  id: string;
  addedAt: string;
  seen?: Seen;
}

const REPO_ID = /^[\w.-]{1,100}\/[\w.-]{1,100}$/;
const VERDICTS: readonly Verdict[] = ["healthy", "caution", "avoid"];

export function isValidId(kind: TrackedKind, id: string): boolean {
  return kind === "repo" ? REPO_ID.test(id) : isValidPackageName(id);
}

const sameItem = (kind: TrackedKind, id: string) => (item: TrackedItem) =>
  item.kind === kind && item.id.toLowerCase() === id.toLowerCase();

function parseSeen(value: unknown): Seen | undefined {
  if (!value || typeof value !== "object") return undefined;
  const { at, verdicts, sha } = value as Record<string, unknown>;
  if (typeof at !== "string" || !verdicts || typeof verdicts !== "object") return undefined;
  const clean = Object.fromEntries(
    Object.entries(verdicts).filter(([, v]) => VERDICTS.includes(v as Verdict)),
  ) as Record<string, Verdict>;
  return { at, verdicts: clean, ...(typeof sha === "string" ? { sha } : {}) };
}

/** Reads the stored list defensively: it's user-editable storage, so anything can be in it. */
export function parseTracked(raw: string | null): TrackedItem[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const items: TrackedItem[] = [];
    for (const entry of value) {
      if (!entry || typeof entry !== "object") continue;
      const { kind, id, addedAt, seen } = entry as Record<string, unknown>;
      if ((kind !== "package" && kind !== "repo") || typeof id !== "string") continue;
      if (!isValidId(kind, id) || items.some(sameItem(kind, id))) continue;
      items.push({
        kind,
        id,
        addedAt: typeof addedAt === "string" ? addedAt : new Date(0).toISOString(),
        seen: parseSeen(seen),
      });
    }
    return items.slice(0, MAX_TRACKED);
  } catch {
    return [];
  }
}

export const isTracked = (items: TrackedItem[], kind: TrackedKind, id: string) =>
  items.some(sameItem(kind, id));

export function track(items: TrackedItem[], kind: TrackedKind, id: string, now: Date) {
  if (isTracked(items, kind, id) || items.length >= MAX_TRACKED || !isValidId(kind, id)) {
    return items;
  }
  return [...items, { kind, id, addedAt: now.toISOString() }];
}

export const untrack = (items: TrackedItem[], kind: TrackedKind, id: string) =>
  items.filter((item) => !sameItem(kind, id)(item));

/** Records what the visitor just saw, so "changed since" starts from here. */
export function markSeen(items: TrackedItem[], kind: TrackedKind, id: string, seen: Seen) {
  return items.map((item) => (sameItem(kind, id)(item) ? { ...item, seen } : item));
}

// ── Changes since the last visit ───────────────────────────────────────────────

const SEVERITY: Record<Verdict, number> = { healthy: 0, caution: 1, avoid: 2 };

export interface SinceLastVisit {
  /** Names whose verdict got worse, then better. New names aren't counted as changes. */
  worse: { name: string; from: Verdict; to: Verdict }[];
  better: { name: string; from: Verdict; to: Verdict }[];
  /** Repository only: the dependency list was read at a different commit. */
  newCommit: boolean;
}

export function sinceLastVisit(
  seen: Seen | undefined,
  current: { verdicts: Record<string, Verdict>; sha?: string },
): SinceLastVisit {
  const result: SinceLastVisit = { worse: [], better: [], newCommit: false };
  if (!seen) return result;
  for (const [name, to] of Object.entries(current.verdicts)) {
    const from = seen.verdicts[name];
    if (!from || from === to) continue;
    (SEVERITY[to] > SEVERITY[from] ? result.worse : result.better).push({ name, from, to });
  }
  result.newCommit = Boolean(seen.sha && current.sha && seen.sha !== current.sha);
  return result;
}

// ── Moving the list between browsers, without a server ─────────────────────────

/** The list as a URL-safe string: kinds and ids only, nothing about the visitor. */
export function encodeShare(items: TrackedItem[]): string {
  const compact = items.map((item) => `${item.kind === "repo" ? "r" : "p"}:${item.id}`);
  const bytes = new TextEncoder().encode(compact.join("\n"));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export function decodeShare(value: string): { kind: TrackedKind; id: string }[] {
  try {
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return text
      .split("\n")
      .map((line) => {
        const kind: TrackedKind = line.startsWith("r:") ? "repo" : "package";
        return { kind, id: line.slice(2) };
      })
      .filter(({ kind, id }) => isValidId(kind, id))
      .slice(0, MAX_TRACKED);
  } catch {
    return [];
  }
}
