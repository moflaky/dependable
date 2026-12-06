import type { Metadata } from "next";
import { CATEGORIES } from "@/components/categories";
import { Container } from "@/components/container";
import { PageHeader } from "@/components/page-header";
import { VERDICTS } from "@/components/report/tone";
import { VerdictBadge } from "@/components/report/verdict-badge";
import { Section } from "@/components/section";
import type { Verdict } from "@/lib/health/types";

export const metadata: Metadata = {
  title: "How it works",
  description: "What dependable checks, how it reaches a verdict, and where the data comes from.",
};

const VERDICT_RULES: Record<Verdict, string> = {
  healthy: "No serious problems and at most one minor concern.",
  caution: "Two or more minor concerns, such as a stale repository plus falling usage.",
  avoid: "Any serious problem: deprecated, archived, unlicensed, or a high-severity vulnerability.",
};

export default function AboutPage() {
  return (
    <Container className="numbered flex flex-col gap-12 py-10 sm:py-14">
      <PageHeader kicker="Method" title="How it works">
        <p className="text-lg">
          Picking a dependency means trusting strangers with your project. dependable gathers what
          you&apos;d otherwise check across five browser tabs and turns it into a verdict you can
          read in ten seconds, with every reason listed underneath.
        </p>
      </PageHeader>

      <Section title="Three verdicts">
        <dl className="flex flex-col divide-y divide-line border-y border-line">
          {(Object.keys(VERDICTS) as Verdict[]).map((verdict) => (
            <div key={verdict} className="flex flex-col gap-1.5 py-3.5 sm:flex-row sm:gap-6">
              <dt className="shrink-0 sm:w-48">
                <VerdictBadge verdict={verdict} />
              </dt>
              <dd className="text-muted">{VERDICT_RULES[verdict]}</dd>
            </div>
          ))}
        </dl>
        <p className="max-w-2xl font-serif text-lg leading-snug">
          Old isn&apos;t automatically bad. A small package with no dependencies, no known
          vulnerabilities, and millions of weekly downloads may simply be finished. dependable
          treats that as stable, not abandoned.
        </p>
      </Section>

      <Section title="What it checks">
        <div className="grid gap-x-10 sm:grid-cols-2">
          {CATEGORIES.map((category, i) => (
            <div key={category.id} className="flex flex-col gap-2 border-t border-line py-4">
              <h3 className="flex items-baseline gap-3 font-medium">
                <span className="figure text-lg text-muted">{i + 1}</span>
                {category.title}
              </h3>
              <ul className="flex flex-col gap-1 pl-7 text-sm text-muted">
                {category.checks.map((check) => (
                  <li
                    key={check}
                    className="before:mr-2 before:text-line-strong before:content-['–']"
                  >
                    {check}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Where the data comes from">
        <p className="max-w-2xl text-muted">
          Package metadata and download counts come from the public npm registry. Repository
          activity comes from GitHub. Vulnerabilities come from OSV, the open database that
          aggregates GitHub Security Advisories and others.
        </p>
        <p className="max-w-2xl text-muted">
          Results are kept in Postgres and refreshed every few hours, so pages load instantly and
          the site stays well inside every API&apos;s rate limits. Each check also records a daily
          snapshot, building a history of how a package&apos;s health changes over time.
        </p>
      </Section>
    </Container>
  );
}
