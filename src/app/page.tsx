import Link from "next/link";
import { Suspense } from "react";
import { CATEGORIES } from "@/components/categories";
import { Container } from "@/components/container";
import { RecentChecks } from "@/components/recent-checks";
import { SearchBox } from "@/components/search/search-box";
import { packagePath, repoPath } from "@/lib/paths";

const EXAMPLES = ["zod", "express", "moment", "request", "@tanstack/react-query"];
const REPO_EXAMPLE = { owner: "expressjs", repo: "express" };

export default function HomePage() {
  return (
    <>
      <section className="border-b border-line">
        <Container className="flex flex-col gap-8 py-20 sm:py-28">
          <div className="flex max-w-2xl flex-col gap-5">
            <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
              Should you depend on it?
            </h1>
            <p className="text-lg text-pretty text-muted sm:text-xl">
              Check an npm package before you install it. Maintenance, security, and adoption,
              boiled down to one plain answer, with the evidence underneath.
            </p>
          </div>

          <div className="flex max-w-2xl flex-col gap-4">
            <SearchBox placeholder="Search for a package, or paste a GitHub repo" />
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
              Try
              {EXAMPLES.map((name) => (
                <Link
                  key={name}
                  href={packagePath(name)}
                  className="font-mono text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
                >
                  {name}
                </Link>
              ))}
            </p>
            <p className="text-sm text-muted">
              Checking a whole project? Paste its GitHub URL to see every dependency at once, like{" "}
              <Link
                href={repoPath(REPO_EXAMPLE.owner, REPO_EXAMPLE.repo)}
                className="font-mono text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
              >
                {REPO_EXAMPLE.owner}/{REPO_EXAMPLE.repo}
              </Link>
              .
            </p>
          </div>
        </Container>
      </section>

      <Container className="flex flex-col gap-16 py-16">
        <Suspense>
          <RecentChecks />
        </Suspense>

        <section aria-labelledby="how-heading" className="flex flex-col gap-6">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="how-heading" className="text-xl font-semibold tracking-tight">
              What it looks at
            </h2>
            <Link href="/about" className="text-sm text-accent hover:underline">
              How verdicts work →
            </Link>
          </div>
          <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
            {CATEGORIES.map((category) => (
              <div key={category.id} className="flex flex-col gap-1">
                <dt className="font-medium">{category.title}</dt>
                <dd className="text-muted">{category.summary}</dd>
              </div>
            ))}
          </dl>
        </section>
      </Container>
    </>
  );
}
