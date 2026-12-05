"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

interface AutoRefreshProps {
  seconds?: number;
  /** Stop after this many refreshes, so an abandoned tab goes quiet. */
  maxRefreshes?: number;
  /** Ask the server to work through the refresh queue before each refresh. */
  pump?: boolean;
}

/**
 * Re-renders this page's server components every few seconds, for pages waiting on queued
 * work. One cycle at a time: the next starts only after the previous refresh was requested.
 */
export function AutoRefresh({ seconds = 5, maxRefreshes = 60, pump = false }: AutoRefreshProps) {
  const router = useRouter();

  useEffect(() => {
    let count = 0;
    let timer: ReturnType<typeof setTimeout>;
    const controller = new AbortController();

    const cycle = async () => {
      if (document.visibilityState === "visible") {
        if (pump) {
          await fetch("/api/queue/pump", { method: "POST", signal: controller.signal }).catch(
            () => {},
          );
        }
        if (controller.signal.aborted) return;
        router.refresh();
        count += 1;
      }
      if (count < maxRefreshes) timer = setTimeout(cycle, seconds * 1000);
    };

    timer = setTimeout(cycle, pump ? 0 : seconds * 1000);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [router, seconds, maxRefreshes, pump]);

  return null;
}
