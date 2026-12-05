import { fetchJson } from "@/lib/http";

const SEARCH_API = "https://registry.npmjs.org/-/v1/search";
const MAX_RESULTS = 8;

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

export async function searchPackages(query: string): Promise<SearchHit[]> {
  const text = query.trim().slice(0, 100);
  if (!text) return [];
  const params = new URLSearchParams({ text, size: String(MAX_RESULTS) });
  return toSearchHits(await fetchJson<SearchResponse>(`${SEARCH_API}?${params}`));
}
