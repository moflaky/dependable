import Link from "next/link";
import { VerdictBadge } from "@/components/report/verdict-badge";
import { packagePath } from "@/lib/paths";
import { getRecentChecks } from "@/lib/report";

/** The latest packages anyone checked, read from Postgres. Renders nothing until there are some. */
export async function RecentChecks() {
  const checks = await getRecentChecks(8);
  if (checks.length === 0) return null;

  return (
    <section aria-labelledby="recent-heading" className="flex flex-col gap-3">
      <h2 id="recent-heading" className="text-sm font-medium text-muted">
        Recently checked
      </h2>
      <ul className="grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2">
        {checks.map((check) => (
          <li key={check.name} className="bg-surface">
            <Link
              href={packagePath(check.name)}
              className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-sunken"
            >
              <span className="truncate font-mono text-sm">{check.name}</span>
              <VerdictBadge verdict={check.verdict} size="sm" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
