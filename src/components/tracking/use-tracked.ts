"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { parseTracked, STORAGE_KEY, type TrackedItem } from "@/lib/tracking/tracked";

/** Fired on this tab when the list changes; `storage` covers other tabs. */
const CHANGED = "dependable:tracked-changed";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

function readRaw(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // Storage blocked (private mode, strict settings): tracking just stays empty.
  }
}

const noop = () => () => {};

/**
 * The tracked list from localStorage, shared by every component that uses it.
 * `hydrated` is false during server rendering and the first client render, so buttons can
 * avoid flashing the wrong state.
 */
export function useTracked() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  const hydrated = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const items = useMemo(() => parseTracked(raw), [raw]);

  const update = useCallback((change: (items: TrackedItem[]) => TrackedItem[]) => {
    const current = readRaw();
    const next = JSON.stringify(change(parseTracked(current)));
    if (next === current) return;
    try {
      localStorage.setItem(STORAGE_KEY, next);
      window.dispatchEvent(new Event(CHANGED));
    } catch {
      // Out of quota or blocked: nothing sensible to do but leave the list as it was.
    }
  }, []);

  return { items, update, hydrated };
}
