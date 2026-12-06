"use client";

import Link from "next/link";
import { type ReactNode, useState } from "react";
import { VerdictBadge } from "@/components/report/verdict-badge";
import { packagePath } from "@/lib/paths";
import type { RollUpEntry } from "@/lib/tracking/rollup";

const SHOWN = 5;

function usedBy(entry: RollUpEntry) {
  const where =
    entry.repos.length === 0
      ? "Tracked on its own"
      : entry.repos.length === 1
        ? entry.repos[0]
        : `${entry.repos.length} of your repositories`;
  return entry.kind === "dev" && entry.repos.length > 0 ? `${where}, dev only` : where;
}

function EntryList({
  title,
  entries,
  detail,
}: {
  title: string;
  entries: RollUpEntry[];
  detail: (entry: RollUpEntry) => ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  if (entries.length === 0) return null;
  const hidden = entries.length - SHOWN;
  const shown = expanded ? entries : entries.slice(0, SHOWN);
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="text-sm font-medium text-muted">{title}</h2>
      <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
        {shown.map((entry) => (
          <li
            key={entry.name}
            className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3"
          >
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={packagePath(entry.name)}
                  className="font-mono font-medium break-all hover:underline"
                >
                  {entry.name}
                </Link>
                {entry.verdict !== "healthy" && <VerdictBadge verdict={entry.verdict} size="sm" />}
              </div>
              <p className="text-sm text-muted">{detail(entry)}</p>
            </div>
            <span className="text-xs text-muted">{usedBy(entry)}</span>
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <button
          type="button"
          className="self-start text-sm text-accent hover:underline"
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded ? "Show fewer" : `Show all ${entries.length}`}
        </button>
      )}
    </section>
  );
}

/** What to deal with first across everything tracked, then what could be upgraded. */
export function FixFirst({ fixFirst, behind }: { fixFirst: RollUpEntry[]; behind: RollUpEntry[] }) {
  return (
    <>
      <EntryList
        title="Fix these first"
        entries={fixFirst}
        detail={(entry) => entry.concern ?? "Flagged, see its report for why."}
      />
      <EntryList
        title="Behind a major version"
        entries={behind}
        detail={(entry) => (
          <>
            Asks for <span className="font-mono">{entry.spec}</span>, latest is{" "}
            <span className="font-mono">{entry.latest}</span>
          </>
        )}
      />
    </>
  );
}
