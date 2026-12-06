import Link from "next/link";
import { VerdictBadge } from "@/components/report/verdict-badge";
import { Section } from "@/components/section";
import { packagePath } from "@/lib/paths";
import { getRecentChecks } from "@/lib/report";

/** The latest packages anyone checked, read from Postgres. Renders nothing until there are some. */
export async function RecentChecks() {
  const checks = await getRecentChecks(8);
  if (checks.length === 0) return null;

  return (
    <Section title="Recently checked">
      <ul className="grid border-b border-line sm:grid-cols-2 sm:gap-x-8">
        {checks.map((check) => (
          <li
            key={check.name}
            className="border-t border-line first:border-t-0 sm:[&:nth-child(2)]:border-t-0"
          >
            <Link
              href={packagePath(check.name)}
              className="group flex items-center justify-between gap-4 py-2.5"
            >
              <span className="truncate font-mono text-sm underline-offset-4 group-hover:underline">
                {check.name}
              </span>
              <VerdictBadge verdict={check.verdict} size="sm" />
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
