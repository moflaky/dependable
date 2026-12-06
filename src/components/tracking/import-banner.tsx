"use client";

import { useSyncExternalStore } from "react";
import { decodeShare, isTracked, track, type TrackedItem } from "@/lib/tracking/tracked";

const PREFIX = "#import=";

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function clearHash() {
  history.replaceState(null, "", window.location.pathname);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

/**
 * Offers to add the items in a share link. The list rides in the URL's #fragment, which
 * browsers never send to a server, so sharing a list doesn't tell us anything either.
 */
export function ImportBanner({
  items,
  update,
}: {
  items: TrackedItem[];
  update: (change: (items: TrackedItem[]) => TrackedItem[]) => void;
}) {
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => "",
  );
  if (!hash.startsWith(PREFIX)) return null;

  const incoming = decodeShare(hash.slice(PREFIX.length)).filter(
    ({ kind, id }) => !isTracked(items, kind, id),
  );
  if (incoming.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xs border border-ink/30 bg-surface px-4 py-3 text-sm">
      <p>
        This link has {incoming.length} {incoming.length === 1 ? "thing" : "things"} to track:{" "}
        <span className="font-mono">{incoming.map((item) => item.id).join(", ")}</span>
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            update((list) =>
              incoming.reduce((acc, { kind, id }) => track(acc, kind, id, new Date()), list),
            );
            clearHash();
          }}
          className="rounded-sm bg-ink px-3 py-1.5 font-medium text-bg hover:bg-ink/85"
        >
          Add them
        </button>
        <button
          type="button"
          onClick={clearHash}
          className="rounded-sm px-3 py-1.5 text-muted hover:bg-sunken hover:text-ink"
        >
          No thanks
        </button>
      </div>
    </div>
  );
}
