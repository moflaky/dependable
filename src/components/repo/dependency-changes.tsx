import Link from "next/link";
import { Disclosure } from "@/components/disclosure";
import { formatRecency } from "@/lib/format";
import { packagePath } from "@/lib/paths";
import type { RepoReport } from "@/lib/repo";

type LastChange = NonNullable<RepoReport["manifest"]["lastChange"]>;

/** The most recent change to a repository's dependency list, between two of our reads. */
export function DependencyChanges({
  change,
  repoUrl,
  now,
}: {
  change: LastChange;
  repoUrl: string;
  now: string;
}) {
  const { added, removed, updated } = change.changes;
  const summary = [
    added.length > 0 && `${added.length} added`,
    removed.length > 0 && `${removed.length} removed`,
    updated.length > 0 && `${updated.length} re-ranged`,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <Disclosure
      title="Last dependency change"
      meta={`${summary} · ${formatRecency(change.detectedAt, new Date(now))}`}
    >
      <div className="flex flex-col gap-4 p-4 text-sm">
        <p className="text-muted">
          Between{" "}
          <a
            href={`${repoUrl}/compare/${change.fromSha}...${change.toSha}`}
            className="font-mono text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
          >
            {change.fromSha.slice(0, 7)}…{change.toSha.slice(0, 7)}
          </a>
          , noticed {formatRecency(change.detectedAt, new Date(now))}.
        </p>
        <ChangeList label="Added" names={added.map((d) => ({ name: d.name, detail: d.spec }))} />
        <ChangeList
          label="Re-ranged"
          names={updated.map((d) => ({ name: d.name, detail: `${d.from} → ${d.to}` }))}
        />
        <ChangeList label="Removed" names={removed.map((d) => ({ name: d.name }))} />
      </div>
    </Disclosure>
  );
}

function ChangeList({
  label,
  names,
}: {
  label: string;
  names: { name: string; detail?: string }[];
}) {
  if (names.length === 0) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="text-xs font-medium text-muted">{label}</h3>
      <ul className="flex flex-col gap-1">
        {names.map(({ name, detail }) => (
          <li key={name} className="flex flex-wrap items-baseline gap-x-3 font-mono">
            <Link href={packagePath(name)} className="hover:underline">
              {name}
            </Link>
            {detail && <span className="text-xs text-muted">{detail}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
