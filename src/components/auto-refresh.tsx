"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Re-renders the server components on this page every few seconds, for pages waiting on
 * background work. Stops on its own after `maxRefreshes` so an abandoned tab goes quiet.
 */
export function AutoRefresh({ seconds = 5, maxRefreshes = 60 }) {
  const router = useRouter();

  useEffect(() => {
    let count = 0;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      count += 1;
      if (count > maxRefreshes) clearInterval(timer);
      else router.refresh();
    }, seconds * 1000);
    return () => clearInterval(timer);
  }, [router, seconds, maxRefreshes]);

  return null;
}
