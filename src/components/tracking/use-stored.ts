"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

/** Fired on this tab when a stored value changes; `storage` covers other tabs. */
const CHANGED = "dependable:stored-changed";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // Storage blocked (private mode, strict settings): the value just stays empty.
  }
}

const noop = () => () => {};

/**
 * A value kept in localStorage, shared by every component that reads the same key.
 * `hydrated` is false during server rendering and the first client render, so UI can
 * avoid flashing the wrong state.
 */
export function useStored<T>(key: string, parse: (raw: string | null) => T) {
  const raw = useSyncExternalStore(
    subscribe,
    () => readRaw(key),
    () => null,
  );
  const hydrated = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const value = useMemo(() => parse(raw), [parse, raw]);

  const update = useCallback(
    (change: (value: T) => T) => {
      const current = readRaw(key);
      const next = JSON.stringify(change(parse(current)));
      if (next === current) return;
      try {
        localStorage.setItem(key, next);
        window.dispatchEvent(new Event(CHANGED));
      } catch {
        // Out of quota or blocked: nothing sensible to do but leave it as it was.
      }
    },
    [key, parse],
  );

  return { value, update, hydrated };
}
