import { describe, expect, it } from "vitest";
import {
  decodeShare,
  encodeShare,
  isTracked,
  markSeen,
  MAX_TRACKED,
  parseTracked,
  sinceLastVisit,
  track,
  untrack,
  type TrackedItem,
} from "./tracked";

const now = new Date("2026-12-05T00:00:00Z");

describe("parseTracked", () => {
  it("survives anything in storage", () => {
    expect(parseTracked(null)).toEqual([]);
    expect(parseTracked("not json")).toEqual([]);
    expect(parseTracked('{"a":1}')).toEqual([]);
  });

  it("keeps valid entries once each and drops the rest", () => {
    const raw = JSON.stringify([
      {
        kind: "package",
        id: "zod",
        addedAt: "x",
        seen: { at: "y", verdicts: { zod: "avoid", bad: "nope" } },
      },
      { kind: "package", id: "ZOD", addedAt: "x" },
      { kind: "repo", id: "me/app", addedAt: "x" },
      { kind: "repo", id: "../etc/passwd", addedAt: "x" },
      { kind: "user", id: "me", addedAt: "x" },
    ]);
    expect(parseTracked(raw)).toEqual([
      { kind: "package", id: "zod", addedAt: "x", seen: { at: "y", verdicts: { zod: "avoid" } } },
      { kind: "repo", id: "me/app", addedAt: "x", seen: undefined },
    ]);
  });
});

describe("track and untrack", () => {
  it("adds once, case-insensitively for repos, and removes", () => {
    let items = track([], "repo", "Me/App", now);
    items = track(items, "repo", "me/app", now);
    expect(items).toHaveLength(1);
    expect(isTracked(items, "repo", "ME/APP")).toBe(true);
    expect(untrack(items, "repo", "me/app")).toEqual([]);
  });

  it("refuses invalid ids and a full list", () => {
    expect(track([], "package", "Not Valid", now)).toEqual([]);
    const full = Array.from({ length: MAX_TRACKED }, (_, i) => ({
      kind: "package" as const,
      id: `pkg-${i}`,
      addedAt: "x",
    }));
    expect(track(full, "package", "zod", now)).toBe(full);
  });

  it("marks what was seen on just that item", () => {
    const items = track(track([], "package", "a", now), "package", "b", now);
    const seen = { at: "t", verdicts: { a: "healthy" as const } };
    expect(markSeen(items, "package", "a", seen).map((i) => i.seen)).toEqual([seen, undefined]);
  });
});

describe("sinceLastVisit", () => {
  it("reports verdicts that moved and a new commit, ignoring new names", () => {
    const seen = {
      at: "t",
      sha: "abc",
      verdicts: { a: "healthy", b: "avoid", c: "caution" },
    } as const;
    const result = sinceLastVisit(seen, {
      sha: "def",
      verdicts: { a: "caution", b: "healthy", c: "caution", d: "avoid" },
    });
    expect(result).toEqual({
      worse: [{ name: "a", from: "healthy", to: "caution" }],
      better: [{ name: "b", from: "avoid", to: "healthy" }],
      newCommit: true,
    });
  });

  it("has nothing to say before the first visit", () => {
    expect(sinceLastVisit(undefined, { verdicts: { a: "avoid" } })).toEqual({
      worse: [],
      better: [],
      newCommit: false,
    });
  });
});

describe("share links", () => {
  it("round-trip kinds and ids, dropping anything invalid", () => {
    const items: TrackedItem[] = [
      { kind: "package", id: "@tanstack/react-query", addedAt: "x" },
      { kind: "repo", id: "vercel/next.js", addedAt: "x" },
    ];
    const encoded = encodeShare(items);
    expect(encoded).toMatch(/^[\w-]+$/);
    expect(decodeShare(encoded)).toEqual([
      { kind: "package", id: "@tanstack/react-query" },
      { kind: "repo", id: "vercel/next.js" },
    ]);
    expect(decodeShare("%%%")).toEqual([]);
  });
});
