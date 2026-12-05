"use client";

import { useEffect, useState } from "react";
import type { SearchHit } from "@/lib/npm/search";

const DEBOUNCE_MS = 150;

/** Debounced autocomplete. Stale responses are aborted so results never arrive out of order. */
export function usePackageSearch(query: string): SearchHit[] {
  const [hits, setHits] = useState<SearchHit[]>([]);
  const trimmed = query.trim();

  useEffect(() => {
    if (!trimmed) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (response.ok) setHits(await response.json());
      } catch {
        // Aborted or offline: keep the previous suggestions.
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed]);

  return trimmed ? hits : [];
}
