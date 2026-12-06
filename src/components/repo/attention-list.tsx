import Link from "next/link";
import { Suspense } from "react";
import { MigrationGuides } from "@/components/migration-guides";
import { VerdictBadge } from "@/components/report/verdict-badge";
import { packagePath } from "@/lib/paths";
import type { RepoPackage } from "@/lib/repo";
import { guidesFor } from "@/lib/similar/guides";
import { SwapSuggestion } from "./swap-suggestion";

type Ready = Extract<RepoPackage, { state: "ready" }>;

/** Suggestions cost a search each on a cold cache; past this many rows, the link is enough. */
const SUGGESTED = 20;

export function KindTag({ kind }: { kind: RepoPackage["kind"] }) {
  if (kind === "prod") return null;
  return (
    <span
      className="shrink-0 rounded-xs border border-line px-1 text-[0.625rem] font-semibold tracking-[0.08em] text-muted uppercase"
      title="devDependency"
    >
      dev
    </span>
  );
}

/** Flagged dependencies: what's wrong with each, and what to compare it against. */
export function AttentionList({ packages }: { packages: Ready[] }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {packages.map((pkg, index) => {
        const [first, ...rest] = pkg.concerns;
        const guides = guidesFor(pkg.name);
        return (
          <li
            key={pkg.name}
            className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={packagePath(pkg.name)}
                  className="font-mono font-medium break-all hover:underline"
                >
                  {pkg.name}
                </Link>
                <VerdictBadge verdict={pkg.verdict} size="sm" />
                <KindTag kind={pkg.kind} />
              </div>
              {first && (
                <p className="mt-1 text-sm text-pretty text-muted">
                  {first.title}
                  {rest.length > 0 && <span> · {rest.length} more</span>}
                </p>
              )}
              {guides.length > 0 && (
                <div className="mt-2">
                  <MigrationGuides guides={guides} inline />
                </div>
              )}
            </div>
            {index < SUGGESTED && (
              <div className="shrink-0">
                <Suspense fallback={null}>
                  <SwapSuggestion name={pkg.name} />
                </Suspense>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
