"use client";

import { useEffect, useMemo, useState } from "react";
import { SearchBox } from "@/components/search/search-box";
import { HISTORY_KEY, parseHistory, recordSnapshot } from "@/lib/tracking/history";
import { rollUp } from "@/lib/tracking/rollup";
import type { TrackedStatus } from "@/lib/tracking/status";
import { encodeShare, markSeen, untrack, type TrackedItem } from "@/lib/tracking/tracked";
import { FixFirst } from "./fix-first";
import { ImportBanner } from "./import-banner";
import { RollUpSummary } from "./rollup-summary";
import { TrackedRow } from "./tracked-row";
import { statusKey, useTrackedStatuses } from "./use-tracked-statuses";
import { useStored } from "./use-stored";
import { useTracked } from "./use-tracked";

/** The roll-up earns its space once there's more than one thing to add up. */
const ROLLUP_FROM = 2;

/** A status complete enough to remember as "seen": nothing still being checked. */
function seenFrom(status: TrackedStatus | undefined) {
  if (status?.status !== "ok" || (status.kind === "repo" && status.pending > 0)) return null;
  return {
    at: new Date().toISOString(),
    verdicts: status.verdicts,
    ...(status.kind === "repo" ? { sha: status.sha } : {}),
  };
}

export function TrackedDashboard() {
  const { items, update, hydrated } = useTracked();
  const { statuses, failed } = useTrackedStatuses(items, hydrated);
  const { value: history, update: updateHistory } = useStored(HISTORY_KEY, parseHistory);
  const [copied, setCopied] = useState(false);
  const rollup = useMemo(
    () => (items.length >= ROLLUP_FROM && statuses.size > 0 ? rollUp(items, statuses) : null),
    [items, statuses],
  );

  // Once everything has been checked, today's totals go into this browser's history.
  const settled =
    rollup !== null &&
    rollup.pending === 0 &&
    items.every((item) => {
      const status = statuses.get(statusKey(item));
      return status !== undefined && status.status !== "pending";
    });
  useEffect(() => {
    if (!settled || !rollup) return;
    updateHistory((list) => recordSnapshot(list, rollup.counts, new Date()));
  }, [settled, rollup, updateHistory]);

  // Things added from a share link have no baseline yet: their first complete status is it.
  useEffect(() => {
    for (const item of items) {
      const seen = item.seen ? null : seenFrom(statuses.get(statusKey(item)));
      if (seen) update((list) => markSeen(list, item.kind, item.id, seen));
    }
  }, [items, statuses, update]);

  if (!hydrated) return <DashboardSkeleton />;
  const now = new Date(); // Browser only: the server renders the skeleton above.

  const groups: [string, TrackedItem[]][] = [
    ["Repositories", items.filter((item) => item.kind === "repo")],
    ["Packages", items.filter((item) => item.kind === "package")],
  ];

  return (
    <div className="flex flex-col gap-8">
      <ImportBanner items={items} update={update} />

      {items.length === 0 ? (
        <div className="flex max-w-xl flex-col gap-4 text-muted">
          <p>
            Nothing tracked yet. Open any package or repository and hit <strong>Track</strong>. It
            shows up here, and next time you&apos;ll see what changed since you last looked.
          </p>
          <SearchBox size="md" placeholder="Search for a package, or paste a GitHub repo" />
        </div>
      ) : (
        <>
          {failed && (
            <p className="rounded-lg border border-warn/40 bg-warn-soft px-4 py-3 text-sm">
              Couldn&apos;t load the latest statuses. Showing what we have; try again in a minute.
            </p>
          )}
          {rollup && <RollUpSummary rollup={rollup} history={history} />}
          {rollup && <FixFirst fixFirst={rollup.fixFirst} behind={rollup.behind} />}
          {groups.map(
            ([title, group]) =>
              group.length > 0 && (
                <section key={title} aria-label={title} className="flex flex-col gap-3">
                  <h2 className="text-sm font-medium text-muted">{title}</h2>
                  <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
                    {group.map((item) => (
                      <TrackedRow
                        key={statusKey(item)}
                        item={item}
                        status={statuses.get(statusKey(item))}
                        now={now}
                        onUntrack={() => update((list) => untrack(list, item.kind, item.id))}
                      />
                    ))}
                  </ul>
                </section>
              ),
          )}

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <button
              type="button"
              className="text-accent hover:underline"
              onClick={() => {
                for (const item of items) {
                  const seen = seenFrom(statuses.get(statusKey(item)));
                  if (seen) update((list) => markSeen(list, item.kind, item.id, seen));
                }
              }}
            >
              Mark everything as seen
            </button>
            <button
              type="button"
              className="text-accent hover:underline"
              onClick={async () => {
                const link = `${window.location.origin}/tracked#import=${encodeShare(items)}`;
                await navigator.clipboard.writeText(link).catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 2_000);
              }}
            >
              {copied ? "Copied" : "Copy a link to this list"}
            </button>
            <span className="text-muted">Opens it in another browser. No account involved.</span>
          </div>
        </>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading tracked list">
      <div className="h-5 w-32 rounded-md bg-sunken" />
      <div className="h-40 rounded-xl bg-sunken" />
    </div>
  );
}
