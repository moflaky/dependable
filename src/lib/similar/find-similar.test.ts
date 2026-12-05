import { describe, expect, it, vi } from "vitest";
import type { SearchCandidate } from "@/lib/npm/search";
import {
  curatedAlternatives,
  familyKey,
  findSimilar,
  isSameFamily,
  keywordQueries,
  meaningfulKeywords,
  pickAlternatives,
} from "./find-similar";
import { ALTERNATIVE_GROUPS } from "./groups";

const candidate = (name: string, keywords: string[], weeklyDownloads = 1_000_000) => ({
  name,
  keywords,
  weeklyDownloads,
});

describe("curated groups", () => {
  it("never lists a package twice in one group", () => {
    for (const group of ALTERNATIVE_GROUPS) {
      expect(new Set(group.packages).size).toBe(group.packages.length);
    }
  });

  it("returns the rest of the group, in order", () => {
    expect(curatedAlternatives("moment")).toEqual({
      label: "date libraries",
      names: ["date-fns", "dayjs", "luxon", "@js-joda/core"],
    });
    expect(curatedAlternatives("not-in-any-group")).toBeNull();
  });
});

describe("isSameFamily", () => {
  it.each([
    ["moment", "moment-timezone"],
    ["date-fns", "@date-fns/tz"],
    ["express", "@types/express"],
    ["@tanstack/react-query", "@tanstack/query-core"],
    ["marked", "eslint-plugin-marked"],
  ])("%s and %s are one family", (a, b) => expect(isSameFamily(a, b)).toBe(true));

  it("does not confuse unrelated names", () => {
    expect(isSameFamily("ms", "msw")).toBe(false);
  });
});

describe("familyKey", () => {
  it("groups by scope or first name segment", () => {
    expect(familyKey("@babel/core")).toBe("@babel");
    expect(familyKey("mdast-util-gfm")).toBe("mdast");
    expect(familyKey("lodash.merge")).toBe("lodash");
  });
});

describe("meaningfulKeywords", () => {
  it("drops generic words, the package's own name, and phrases", () => {
    expect(
      meaningfulKeywords("zod", [
        "typescript",
        "zod",
        "schema",
        "type safe",
        "validation",
        "x",
        "y",
      ]),
    ).toEqual(["schema", "validation", "x"]);
  });
});

describe("keywordQueries", () => {
  it("pairs the first keyword with each other one", () => {
    expect(keywordQueries(["date", "time", "format"])).toEqual([
      "keywords:date keywords:time",
      "keywords:date keywords:format",
    ]);
    expect(keywordQueries(["date"])).toEqual(["keywords:date"]);
    expect(keywordQueries([])).toEqual([]);
  });
});

describe("pickAlternatives", () => {
  const keywords = ["markdown", "parser"];

  it("keeps relevant, popular packages from different projects, in search order", () => {
    const picks = pickAlternatives("marked", keywords, [
      candidate("markdown-it", ["markdown", "parser"]),
      candidate("mdast-util-gfm", ["markdown", "parser"]),
      candidate("mdast-util-to-string", ["markdown", "parser"]),
      candidate("left-pad", ["markdown"]),
      candidate("spam-markdown", ["markdown", "parser"], 50),
      candidate("marked-highlight", ["markdown", "parser"]),
    ]);
    expect(picks).toEqual(["markdown-it", "mdast-util-gfm"]);
  });
});

describe("findSimilar", () => {
  it("uses the curated group without searching", async () => {
    const search = vi.fn();
    expect((await findSimilar("zod", [], search)).label).toBe("schema validators");
    expect(search).not.toHaveBeenCalled();
  });

  it("falls back to keyword search and merges queries without duplicates", async () => {
    const results: Record<string, SearchCandidate[]> = {
      "keywords:pdf keywords:render": [candidate("pdfjs-dist", ["pdf", "render"])],
      "keywords:pdf keywords:generate": [
        candidate("pdfjs-dist", ["pdf", "generate"]),
        candidate("pdfkit", ["pdf", "generate"]),
      ],
    };
    const similar = await findSimilar(
      "my-pdf",
      ["javascript", "pdf", "render", "generate"],
      async (q) => results[q] ?? [],
    );
    expect(similar).toEqual({ label: null, names: ["pdfjs-dist", "pdfkit"] });
  });

  it("finds nothing without specific keywords", async () => {
    expect(await findSimilar("thing", ["javascript"], async () => [])).toEqual({
      label: null,
      names: [],
    });
  });
});
