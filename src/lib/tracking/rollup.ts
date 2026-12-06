import type { Verdict } from "@/lib/health/types";
import type { DependencyKind } from "@/lib/repo/manifest";
import type { TrackedStatus } from "./status";
import { sinceLastVisit, type TrackedItem } from "./tracked";

/**
 * Everything tracked, added up. Packages are counted once each, by name, however many
 * tracked repositories use them and whether or not they're also tracked on their own.
 */

export interface RollUpEntry {
  name: string;
  verdict: Verdict;
  concern: string | null;
  /** Runtime if any tracked repository uses it at runtime. */
  kind: DependencyKind;
  /** The tracked repositories that depend on it; empty for a package tracked on its own. */
  repos: string[];
  spec?: string;
  latest?: string;
}

export interface RollUp {
  /** Unique packages with a verdict so far. */
  total: number;
  counts: Record<Verdict, number>;
  /** Still being checked, summed across repositories (may count a shared one twice). */
  pending: number;
  repos: { id: string; fullName: string; counts: Record<Verdict, number>; pending: number }[];
  /** Flagged packages: Think twice first, then the most widely used, runtime before dev. */
  fixFirst: RollUpEntry[];
  /** Dependencies whose range can't install the latest major, most widely used first. */
  behind: RollUpEntry[];
  /** Names whose verdict moved since the visitor last looked, deduped. */
  worse: string[];
  better: string[];
}

const SEVERITY: Record<Verdict, number> = { avoid: 0, caution: 1, healthy: 2 };

export function rollUp(items: TrackedItem[], statuses: Map<string, TrackedStatus>): RollUp {
  const verdicts = new Map<string, Verdict>();
  const entries = new Map<string, RollUpEntry>();
  const behind = new Set<string>();
  const worse = new Set<string>();
  const better = new Set<string>();
  const repos: RollUp["repos"] = [];
  let pending = 0;

  const entry = (name: string, verdict: Verdict, concern: string | null, kind: DependencyKind) => {
    const existing = entries.get(name);
    if (existing) {
      if (kind === "prod") existing.kind = "prod";
      existing.concern ??= concern;
      return existing;
    }
    const created: RollUpEntry = { name, verdict, concern, kind, repos: [] };
    entries.set(name, created);
    return created;
  };

  for (const item of items) {
    const status = statuses.get(`${item.kind}:${item.id}`);
    if (status?.status !== "ok") continue;

    for (const [name, verdict] of Object.entries(status.verdicts)) verdicts.set(name, verdict);
    const moved = sinceLastVisit(item.seen, {
      verdicts: status.verdicts,
      ...(status.kind === "repo" ? { sha: status.sha } : {}),
    });
    for (const { name } of moved.worse) worse.add(name);
    for (const { name } of moved.better) better.add(name);

    if (status.kind === "package") {
      const name = Object.keys(status.verdicts)[0] ?? status.id;
      if (status.verdict !== "healthy") entry(name, status.verdict, status.concern, "prod");
      continue;
    }

    const repo = status;
    pending += repo.pending;
    repos.push({
      id: repo.id,
      fullName: repo.fullName,
      counts: repo.counts,
      pending: repo.pending,
    });
    for (const note of repo.notes) {
      const found = entry(note.name, note.verdict, note.concern, note.kind);
      found.repos.push(repo.fullName);
      found.spec ??= note.spec;
      found.latest ??= note.latest;
      if (note.behind) behind.add(note.name);
    }
  }

  const counts: Record<Verdict, number> = { avoid: 0, caution: 0, healthy: 0 };
  for (const verdict of verdicts.values()) counts[verdict] += 1;

  const byUse = (a: RollUpEntry, b: RollUpEntry) =>
    b.repos.length - a.repos.length ||
    (a.kind === b.kind ? 0 : a.kind === "prod" ? -1 : 1) ||
    a.name.localeCompare(b.name);
  const all = [...entries.values()];

  return {
    total: verdicts.size,
    counts,
    pending,
    repos,
    fixFirst: all
      .filter((e) => e.verdict !== "healthy")
      .sort((a, b) => SEVERITY[a.verdict] - SEVERITY[b.verdict] || byUse(a, b)),
    behind: all.filter((e) => behind.has(e.name)).sort(byUse),
    worse: [...worse].sort(),
    better: [...better].sort(),
  };
}
