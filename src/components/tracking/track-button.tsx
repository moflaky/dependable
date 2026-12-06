"use client";

import { useEffect } from "react";
import type { Verdict } from "@/lib/health/types";
import {
  isTracked,
  markSeen,
  MAX_TRACKED,
  track,
  untrack,
  type TrackedKind,
} from "@/lib/tracking/tracked";
import { useTracked } from "./use-tracked";

interface TrackButtonProps {
  kind: TrackedKind;
  id: string;
  /**
   * What this page shows right now. While the item is tracked, viewing the page records it
   * as seen, so the dashboard's "since your last visit" starts from here. Omit while the
   * page is incomplete (packages still being checked).
   */
  current?: { verdicts: Record<string, Verdict>; sha?: string };
}

/** Adds this package or repository to the visitor's tracked list, kept in their browser. */
export function TrackButton({ kind, id, current }: TrackButtonProps) {
  const { items, update, hydrated } = useTracked();
  const tracked = isTracked(items, kind, id);
  const full = !tracked && items.length >= MAX_TRACKED;
  const currentKey = current ? JSON.stringify(current) : null;

  useEffect(() => {
    if (!tracked || !currentKey) return;
    const seen = { ...JSON.parse(currentKey), at: new Date().toISOString() };
    update((list) => markSeen(list, kind, id, seen));
  }, [tracked, currentKey, kind, id, update]);

  return (
    <button
      type="button"
      disabled={!hydrated || full}
      aria-pressed={hydrated ? tracked : undefined}
      title={
        full
          ? `You're tracking ${MAX_TRACKED} things already`
          : "Saved in this browser only. No account needed."
      }
      onClick={() =>
        update((list) => (tracked ? untrack(list, kind, id) : track(list, kind, id, new Date())))
      }
      className="inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-line-strong bg-surface px-3.5 text-sm font-medium transition-colors hover:border-ink/40 hover:bg-sunken disabled:opacity-50 aria-pressed:border-ink/40"
    >
      <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
        <path
          d="M8 1.8l1.8 3.9 4.2.5-3.1 2.9.8 4.2L8 11.2l-3.7 2.1.8-4.2L2 6.2l4.2-.5z"
          fill={tracked ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      </svg>
      {tracked ? "Tracking" : "Track"}
    </button>
  );
}
