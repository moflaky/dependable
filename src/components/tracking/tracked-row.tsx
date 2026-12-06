import Link from "next/link";
import { TONE_STYLES, VERDICTS } from "@/components/report/tone";
import { VerdictBadge } from "@/components/report/verdict-badge";
import { formatRecency } from "@/lib/format";
import type { Verdict } from "@/lib/health/types";
import { packagePath, repoPath } from "@/lib/paths";
import type { TrackedStatus } from "@/lib/tracking/status";
import { sinceLastVisit, type TrackedItem } from "@/lib/tracking/tracked";

const PROBLEMS: Record<string, string> = {
  pending: "Being checked now…",
  "not-found": "Not found any more. Deleted, renamed, or made private?",
  unavailable: "Couldn't reach the sources just now.",
  "rate-limited": "Too many new repositories at once. It'll load shortly.",
  invalid: "That name isn't valid.",
};

function href(item: TrackedItem) {
  if (item.kind === "package") return packagePath(item.id);
  const [owner, repo] = item.id.split("/");
  return repoPath(owner, repo);
}

export function TrackedRow({
  item,
  status,
  now,
  onUntrack,
}: {
  item: TrackedItem;
  status: TrackedStatus | undefined;
  now: Date;
  onUntrack: () => void;
}) {
  return (
    <li className="flex items-start justify-between gap-4 px-4 py-3.5">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={href(item)} className="font-mono font-medium break-all hover:underline">
            {status?.status === "ok" && status.kind === "repo" ? status.fullName : item.id}
          </Link>
          {status?.status === "ok" && status.kind === "package" && (
            <VerdictBadge verdict={status.verdict} size="sm" />
          )}
        </div>
        <Details status={status} />
        {status?.status === "ok" && <SinceLastVisit item={item} status={status} now={now} />}
      </div>
      <button
        type="button"
        onClick={onUntrack}
        className="shrink-0 rounded-md px-2 py-1 text-xs text-muted hover:bg-sunken hover:text-ink"
        aria-label={`Stop tracking ${item.id}`}
      >
        Untrack
      </button>
    </li>
  );
}

function Details({ status }: { status: TrackedStatus | undefined }) {
  if (!status) return <p className="text-sm text-muted">Loading…</p>;
  if (status.status !== "ok")
    return <p className="text-sm text-muted">{PROBLEMS[status.status]}</p>;
  if (status.kind === "package") {
    return <p className="text-sm text-muted">{status.concern ?? "No concerns."}</p>;
  }
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {(["avoid", "caution", "healthy"] as const).map((verdict) => (
        <li key={verdict} className="flex items-center gap-1.5">
          <span
            className={`size-1.5 rounded-full ${TONE_STYLES[VERDICTS[verdict].tone].dot}`}
            aria-hidden
          />
          <span className="tabular-nums">{status.counts[verdict]}</span>
          <span className="text-muted">{VERDICTS[verdict].label}</span>
        </li>
      ))}
      {status.pending > 0 && <li className="text-muted">{status.pending} still checking</li>}
    </ul>
  );
}

const listNames = (changes: { name: string }[]) => {
  const names = changes.slice(0, 3).map((c) => c.name);
  return changes.length > 3
    ? `${names.join(", ")} and ${changes.length - 3} more`
    : names.join(", ");
};

function SinceLastVisit({
  item,
  status,
  now,
}: {
  item: TrackedItem;
  status: Extract<TrackedStatus, { status: "ok" }>;
  now: Date;
}) {
  if (!item.seen) return null;
  const sha = status.kind === "repo" ? status.sha : undefined;
  const { worse, better, newCommit } = sinceLastVisit(item.seen, {
    verdicts: status.verdicts,
    sha,
  });
  const since = `since you looked ${formatRecency(item.seen.at, now)}`;

  const line = (tone: "bad" | "good" | "neutral", text: string) => (
    <p className={`text-sm ${tone === "neutral" ? "text-muted" : TONE_STYLES[tone].text}`}>
      {text}
    </p>
  );
  const verdictWord = (v: Verdict) => VERDICTS[v].label.toLowerCase();

  if (item.kind === "package" && worse[0]) {
    return line("bad", `Now “${verdictWord(worse[0].to)}”, ${since}.`);
  }
  if (item.kind === "package" && better[0]) {
    return line("good", `Now “${verdictWord(better[0].to)}”, ${since}.`);
  }
  return (
    <>
      {worse.length > 0 && line("bad", `Got worse ${since}: ${listNames(worse)}.`)}
      {better.length > 0 && line("good", `Improved ${since}: ${listNames(better)}.`)}
      {newCommit &&
        worse.length + better.length === 0 &&
        line("neutral", `New commits ${since}, no verdicts changed.`)}
      {!newCommit && worse.length + better.length === 0 && line("neutral", `No changes ${since}.`)}
    </>
  );
}
