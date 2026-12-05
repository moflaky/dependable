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

interface SearchResponse {
  objects: { package: { name: string; version: string; description?: string } }[];
}

export function toSearchHits(response: SearchResponse): SearchHit[] {
  return response.objects.map(({ package: pkg }) => ({
    name: pkg.name,
    version: pkg.version,
    description: pkg.description ?? null,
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

export async function searchPackages(query: string): Promise<SearchHit[]> {
  const text = query.trim().slice(0, 100);
  if (!text) return [];
  const params = new URLSearchParams({ text, size: String(CANDIDATES) });
  const hits = toSearchHits(await fetchJson<SearchResponse>(`${SEARCH_API}?${params}`));
  return rankHits(hits, text);
}
