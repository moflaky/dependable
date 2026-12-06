import Link from "next/link";
import { Suspense } from "react";
import { CATEGORIES } from "@/components/categories";
import { Container } from "@/components/container";
import { RecentChecks } from "@/components/recent-checks";
import { VerdictStamp } from "@/components/report/verdict-badge";
import { SearchBox } from "@/components/search/search-box";
import { Section } from "@/components/section";
import { packagePath, repoPath } from "@/lib/paths";

const EXAMPLES = ["zod", "express", "moment", "request", "@tanstack/react-query"];
const REPO_EXAMPLE = { owner: "expressjs", repo: "express" };

const exampleLink =
  "font-mono text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink";

export default function HomePage() {
  return (
    <>
      <section className="border-b border-line">
        <Container className="grid gap-12 py-16 sm:py-24 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-end">
          <div className="flex max-w-2xl flex-col gap-8">
            <div className="flex flex-col gap-5">
              <h1 className="font-serif text-[2.75rem] leading-[1.02] font-medium tracking-[-0.025em] text-balance sm:text-[4rem]">
                Should you <em className="font-normal">depend</em> on it?
              </h1>
              <p className="max-w-xl text-lg leading-relaxed text-pretty text-muted">
                Check an npm package before you install it. Maintenance, security and adoption,
                boiled down to one plain answer, with the evidence underneath.
              </p>
            </div>

            <div className="flex flex-col gap-4">
              <SearchBox placeholder="Search for a package, or paste a GitHub repo" />
              <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm text-muted">
                <span className="eyebrow">Try</span>
                {EXAMPLES.map((name) => (
                  <Link key={name} href={packagePath(name)} className={exampleLink}>
                    {name}
                  </Link>
                ))}
              </p>
              <p className="text-sm text-muted">
                Checking a whole project? Paste its GitHub URL to see every dependency at once, like{" "}
                <Link
                  href={repoPath(REPO_EXAMPLE.owner, REPO_EXAMPLE.repo)}
                  className={exampleLink}
                >
                  {REPO_EXAMPLE.owner}/{REPO_EXAMPLE.repo}
                </Link>
                .
              </p>
            </div>
          </div>

          <Specimen />
        </Container>
      </section>

      <Container className="numbered flex flex-col gap-14 py-14">
        <Suspense>
          <RecentChecks />
        </Suspense>

        <Section
          title="What it looks at"
          action={
            <Link href="/about" className="text-sm text-accent hover:underline">
              How verdicts work →
            </Link>
          }
        >
          <dl className="grid gap-x-10 sm:grid-cols-2">
            {CATEGORIES.map((category, i) => (
              <div
                key={category.id}
                className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 border-t border-line py-4"
              >
                <span className="figure text-lg leading-6 text-muted">{i + 1}</span>
                <div className="flex flex-col gap-1">
                  <dt className="font-medium">{category.title}</dt>
                  <dd className="text-sm text-muted">{category.summary}</dd>
                </div>
              </div>
            ))}
          </dl>
        </Section>
      </Container>
    </>
  );
}

/**
 * What a verdict looks like, before anyone has searched: request, which npm marks as
 * deprecated, so the example is true as well as illustrative.
 */
function Specimen() {
  return (
    <Link
      href={packagePath("request")}
      className="group hidden flex-col gap-4 border-t border-ink pt-3 lg:flex"
      aria-label="Example report: request"
    >
      <p className="eyebrow flex justify-between">
        <span>Example</span>
        <span className="transition-colors group-hover:text-ink">Open report →</span>
      </p>
      <p className="font-mono text-2xl font-medium tracking-[-0.03em]">request</p>
      <VerdictStamp verdict="avoid" />
      <p className="flex gap-2.5 border-t border-line pt-3 text-sm">
        <span className="mt-[0.45rem] size-2 shrink-0 bg-bad" aria-hidden />
        <span>
          <span className="font-medium">Deprecated by its author.</span>{" "}
          <span className="text-muted">Still downloaded millions of times a week anyway.</span>
        </span>
      </p>
    </Link>
  );
}
