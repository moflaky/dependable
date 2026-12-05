import { fetchJson } from "@/lib/http";

const SEARCH_API = "https://registry.npmjs.org/-/v1/search";
const MAX_RESULTS = 8;
/** Fetch more than we show, so re-ranking has prefix matches to promote. */
const CANDIDATES = 25;

export interface SearchHit {
  name: string;
  version: string;
  description: string | null;
}

/** A search result with what similarity ranking needs on top of a hit. */
export interface SearchCandidate {
  name: string;
  keywords: string[];
  weeklyDownloads: number;
}

interface SearchResponse {
  objects: {
    package: { name: string; version: string; description?: string; keywords?: string[] };
    downloads?: { weekly?: number };
  }[];
}

async function querySearch(text: string, size: number): Promise<SearchResponse["objects"]> {
  const params = new URLSearchParams({ text: text.slice(0, 200), size: String(size) });
  const response = await fetchJson<SearchResponse>(`${SEARCH_API}?${params}`);
  return response.objects;
}

export function toSearchHits(objects: SearchResponse["objects"]): SearchHit[] {
  return objects.map(({ package: pkg }) => ({
    name: pkg.name,
    version: pkg.version,
    description: pkg.description ?? null,
  }));
}

export function toCandidates(objects: SearchResponse["objects"]): SearchCandidate[] {
  return objects.map(({ package: pkg, downloads }) => ({
    name: pkg.name,
    keywords: (pkg.keywords ?? []).map((k) => k.trim().toLowerCase()),
    weeklyDownloads: downloads?.weekly ?? 0,
  }));
}

/**
 * npm ranks by popularity and text relevance, which buries what someone is typing
 * ("date-fn" → no date-fns). Exact matches go first, then prefix matches,
 * then npm's own order. The sort is stable, so ties keep npm's ranking.
 */
export function rankHits(hits: SearchHit[], query: string): SearchHit[] {
  const q = query.trim().toLowerCase();
  const tier = (name: string) => {
    const bare = name.replace(/^@[^/]+\//, "");
    if (name === q) return 0;
    if (name.startsWith(q) || bare.startsWith(q)) return 1;
    return 2;
  };
  return [...hits].sort((a, b) => tier(a.name) - tier(b.name)).slice(0, MAX_RESULTS);
}

/** Autocomplete for the search box. */
export async function searchPackages(query: string): Promise<SearchHit[]> {
  const text = query.trim().slice(0, 100);
  if (!text) return [];
  return rankHits(toSearchHits(await querySearch(text, CANDIDATES)), text);
}

/** Raw candidates for a structured query such as `keywords:date keywords:time`, in npm's order. */
export async function searchCandidates(text: string): Promise<SearchCandidate[]> {
  return toCandidates(await querySearch(text, CANDIDATES));
}
