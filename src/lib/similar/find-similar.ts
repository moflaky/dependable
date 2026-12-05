import type { SearchCandidate } from "@/lib/npm/search";
import { ALTERNATIVE_GROUPS } from "./groups";

export interface Similar {
  /** What the alternatives have in common, e.g. "schema validators". Null when found by search. */
  label: string | null;
  names: string[];
}

const MAX_ALTERNATIVES = 6;
const MIN_WEEKLY_DOWNLOADS = 20_000;

/** Keywords so broad they say nothing about what a package does. */
const GENERIC = new Set(
  (
    "typescript javascript js ts node nodejs node.js browser type types api app library lib " +
    "util utils utility promise promises es6 es2015 esm module modules commonjs cli tool tools " +
    "simple fast tiny small lightweight framework-agnostic isomorphic universal web hooks"
  ).split(" "),
);

const bareName = (name: string) => name.replace(/^@[^/]+\//, "");
const scopeOf = (name: string) => (name.startsWith("@") ? name.split("/")[0] : null);

/** Plugins, typings, and siblings of a package aren't alternatives to it. */
export function isSameFamily(target: string, candidate: string): boolean {
  if (candidate === target || candidate.startsWith("@types/")) return true;
  const scope = scopeOf(target);
  if (scope && candidate.startsWith(`${scope}/`)) return true;
  const bare = bareName(target);
  return (
    candidate.startsWith(`@${bare}/`) ||
    candidate.startsWith(`${bare}-`) ||
    candidate.endsWith(`-${bare}`) ||
    candidate.endsWith(`/${bare}`)
  );
}

/** Groups `mdast-util-gfm` with `mdast-util-to-string`, so one project can't fill every slot. */
export function familyKey(name: string): string {
  return scopeOf(name) ?? name.split(/[-.]/)[0];
}

/** The keywords worth searching on: specific, single words, not the package's own name. */
export function meaningfulKeywords(name: string, keywords: string[]): string[] {
  const bare = bareName(name);
  return keywords.filter((k) => !GENERIC.has(k) && k !== bare && !/\s/.test(k)).slice(0, 3);
}

export function curatedAlternatives(name: string): Similar | null {
  const group = ALTERNATIVE_GROUPS.find((g) => g.packages.includes(name));
  if (!group) return null;
  return { label: group.label, names: group.packages.filter((p) => p !== name) };
}

/**
 * Keeps candidates that share enough specific keywords with the target, are used for real,
 * and belong to different projects. Precision over recall: no suggestion beats a bad one.
 */
export function pickAlternatives(
  name: string,
  keywords: string[],
  candidates: SearchCandidate[],
): string[] {
  const wanted = new Set(keywords);
  const required = Math.min(2, keywords.length);
  const seenFamilies = new Set([familyKey(name)]);
  const picked: string[] = [];

  for (const candidate of candidates) {
    const shared = candidate.keywords.filter((k) => wanted.has(k)).length;
    const family = familyKey(candidate.name);
    if (
      shared >= required &&
      candidate.weeklyDownloads >= MIN_WEEKLY_DOWNLOADS &&
      !isSameFamily(name, candidate.name) &&
      !seenFamilies.has(family)
    ) {
      picked.push(candidate.name);
      seenFamilies.add(family);
    }
  }
  return picked;
}

/** Search queries to try in order: pairs of keywords, which npm treats as AND. */
export function keywordQueries(keywords: string[]): string[] {
  const [first, ...rest] = keywords;
  if (!first) return [];
  if (rest.length === 0) return [`keywords:${first}`];
  return rest.map((other) => `keywords:${first} keywords:${other}`);
}

export async function findSimilar(
  name: string,
  keywords: string[],
  search: (query: string) => Promise<SearchCandidate[]>,
): Promise<Similar> {
  const curated = curatedAlternatives(name);
  if (curated) return curated;

  const specific = meaningfulKeywords(name, keywords);
  const names: string[] = [];
  for (const query of keywordQueries(specific)) {
    for (const pick of pickAlternatives(name, specific, await search(query))) {
      if (!names.includes(pick)) names.push(pick);
    }
    if (names.length >= MAX_ALTERNATIVES) break;
  }
  return { label: null, names: names.slice(0, MAX_ALTERNATIVES) };
}
