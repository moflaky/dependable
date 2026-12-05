import { describe, expect, it } from "vitest";
import { rankHits, type SearchHit, toCandidates } from "./search";

const hit = (name: string): SearchHit => ({ name, version: "1.0.0", description: null });
const names = (hits: SearchHit[]) => hits.map((h) => h.name);

describe("rankHits", () => {
  it("puts exact matches first, then prefix matches, keeping npm's order otherwise", () => {
    const ranked = rankHits(
      [hit("smol-toml"), hit("date-fns-tz"), hit("p-try"), hit("date-fns")],
      "date-fns",
    );
    expect(names(ranked)).toEqual(["date-fns", "date-fns-tz", "smol-toml", "p-try"]);
  });

  it("matches the unscoped part of scoped names", () => {
    expect(names(rankHits([hit("other"), hit("@tanstack/react-query")], "react-q"))).toEqual([
      "@tanstack/react-query",
      "other",
    ]);
  });

  it("caps the results", () => {
    expect(
      rankHits(
        Array.from({ length: 30 }, (_, i) => hit(`p${i}`)),
        "x",
      ),
    ).toHaveLength(8);
  });
});

describe("toCandidates", () => {
  it("keeps keywords and weekly downloads, defaulting when missing", () => {
    expect(
      toCandidates([
        {
          package: { name: "a", version: "1.0.0", keywords: [" Date ", "time"] },
          downloads: { weekly: 10 },
        },
        { package: { name: "b", version: "1.0.0" } },
      ]),
    ).toEqual([
      { name: "a", keywords: ["date", "time"], weeklyDownloads: 10 },
      { name: "b", keywords: [], weeklyDownloads: 0 },
    ]);
  });
});
