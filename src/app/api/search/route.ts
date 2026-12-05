import type { NextRequest } from "next/server";
import { searchPackages } from "@/lib/npm/search";

/** Autocomplete for the search box. Results are cached at the CDN by query string. */
export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q") ?? "";

  try {
    const hits = await searchPackages(query);
    return Response.json(hits, {
      headers: {
        "cache-control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch {
    return Response.json([], { status: 502, headers: { "cache-control": "no-store" } });
  }
}
