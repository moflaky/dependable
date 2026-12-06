"use client";

import { useEffect, useState } from "react";
import type { TrackedStatus } from "@/lib/tracking/status";
import type { TrackedItem } from "@/lib/tracking/tracked";

const POLL_MS = 3_000;
const MAX_POLLS = 60;

export const statusKey = (item: { kind: string; id: string }) => `${item.kind}:${item.id}`;

const isWaiting = (status: TrackedStatus) =>
  status.status === "pending" ||
  (status.kind === "repo" && status.status === "ok" && status.pending > 0);

/**
 * Fetches statuses for the tracked list. While anything is still being checked, it asks
 * the server to work through the queue and polls again, a few seconds apart.
 */
export function useTrackedStatuses(items: TrackedItem[], enabled: boolean) {
  const [statuses, setStatuses] = useState(new Map<string, TrackedStatus>());
  const [failed, setFailed] = useState(false);
  const ids = items.map(statusKey).join("|");

  useEffect(() => {
    if (!enabled || !ids) return;
    const controller = new AbortController();
    const body = JSON.stringify({
      items: ids.split("|").map((key) => {
        const [kind, ...rest] = key.split(":");
        return { kind, id: rest.join(":") };
      }),
    });
    let polls = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const load = async (pump: boolean) => {
      try {
        if (pump) await fetch("/api/queue/pump", { method: "POST", signal: controller.signal });
        const response = await fetch("/api/tracked", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body,
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const { items: next } = (await response.json()) as { items: TrackedStatus[] };
        setStatuses(new Map(next.map((status) => [statusKey(status), status])));
        setFailed(false);
        if (next.some(isWaiting) && ++polls < MAX_POLLS) {
          timer = setTimeout(() => load(true), POLL_MS);
        }
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    };

    load(false);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [ids, enabled]);

  return { statuses, failed };
}
