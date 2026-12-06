"use client";

import { parseTracked, STORAGE_KEY } from "@/lib/tracking/tracked";
import { useStored } from "./use-stored";

/** The tracked list from localStorage, shared by every component that uses it. */
export function useTracked() {
  const { value: items, update, hydrated } = useStored(STORAGE_KEY, parseTracked);
  return { items, update, hydrated };
}
