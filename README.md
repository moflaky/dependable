# dependable

**Should you depend on it?** Check any npm package before you install it. You get maintenance, security, and adoption boiled down to one plain verdict, with every reason listed underneath.

![The report for zod: a "Looks dependable" verdict, headline stats, a year of weekly downloads, and the findings behind the verdict](docs/report.jpg)

## The problem

Before adding a dependency, a careful engineer opens five tabs: the npm page for the last release, GitHub for commits and issues, an advisory database for vulnerabilities, the license, and download trends. Most people skip it. dependable does that check in one request and answers in a sentence:

- **Looks dependable**: no red flags.
- **Use with care**: two or more things worth knowing.
- **Think twice**: something serious, such as deprecation, an archived repo, no license, or a high-severity vulnerability.

It also compares up to four alternatives side by side (`/compare?p=moment&p=dayjs&p=date-fns`), and checks **a whole repository** at once: paste a GitHub URL and `/repo/{owner}/{name}` reads every `package.json` (workspaces included), then leads with the dependencies that need attention, each with its main concern, a curated alternative to compare against, and a published migration guide where one exists.

## Architecture

```
Browser
  │  static shell from the CDN; the report streams in (Partial Prerendering)
  ▼
Next.js "use cache"          per package, 1 hour  ──── hit ──▶ response
  │ miss
  ▼
Postgres (Neon / PGlite)     per package, 6 hours ──── hit ──▶ evaluate ─▶ response
  │ stale or missing
  ▼
npm registry · npm downloads · GitHub GraphQL · OSV      (in parallel)
  │
  ▼
evaluate(signals, now) ──▶ upsert package + daily snapshot ──▶ response
```

Measured on a production build: the shell's first byte arrives in about 30 ms, a cold report with all four sources takes about 0.6 s, and a cached report about 60 ms. A cold 40-dependency repository report fills in within 30 seconds; a warm one is two queries.

### Staying inside upstream rate limits

Free APIs are the product's whole supply chain, so going upstream is treated as spending a shared budget:

```
page view ──▶ stored report? ── fresh ──▶ serve (free)
                 │ stale / missing
                 ▼
             admitted? (30 uncached per visitor per 10 min, GitHub above its reserve)
                 │ yes ──▶ fetch now                │ no ──▶ serve stale, or "checking…"
                                                     ▼
                                    refresh_queue (one row per package, most urgent wins)
                                                     ▲ drained by
                     waiting pages (POST /api/queue/pump) · a scheduled function every 5 min
```

- **Visitors are counted in Postgres**, in fixed windows keyed by a truncated hash of their IP. Serverless instances share no memory, so an in-memory limiter would limit nothing. ([`guard/`](src/lib/guard))
- **GitHub's budget is read from its own headers** after every request and stored. Below a reserve, lookups fall back from GraphQL to REST (a separate budget), then stop and serve stored data. Background work stops at a much larger reserve than visitors do, so a busy queue never blocks a person. ([`policy.ts`](src/lib/guard/policy.ts))
- **Repository reports never fetch packages inline.** They join the manifest with one batched lookup of stored reports and queue everything missing, so a 150-dependency repo costs the same to view as a 5-dependency one. ([`load-repo-report.ts`](src/lib/repo/load-repo-report.ts))
- **The queue is safe to drain from anywhere.** Workers claim with `DELETE … FOR UPDATE SKIP LOCKED … RETURNING`, finish inside a deadline, put failures back with an attempt count, and fetch each batch's npm downloads in one bulk request (npm's strictest endpoint). ([`drain.ts`](src/lib/queue/drain.ts))
- **Issue flow is read directly, not searched.** GitHub's search API has its own 30-a-minute limit; the newest 100 issues come in the same GraphQL query and busy repos are extrapolated. ([`issue-window.ts`](src/lib/github/issue-window.ts))
- **Why not `after()`?** Under Cache Components, work scheduled during a render runs in the prerender's context, where `fetch` is rejected. Waiting pages call a small, per-visitor-limited pump route instead.

### Decisions worth reading

- **Health is never stored.** Postgres holds raw _signals_; the verdict is recomputed from them on every read. Improving a rule fixes every stored report at once, with no refetching. ([`load-report.ts`](src/lib/report/load-report.ts))
- **Stale-while-error.** If the upstream APIs fail or rate-limit, the last good report is served and labelled as out of date instead of an error page. If the database is down, the app keeps working without it. Concurrent requests for the same package share one upstream fetch.
- **Failures are not silent.** If the vulnerability lookup fails, the refresh fails. A report that quietly skipped OSV would claim "no known vulnerabilities", which is worse than no report. ([`collect.ts`](src/lib/report/collect.ts))
- **Rules are open for extension.** Each rule is a pure function that answers one question and returns at most one finding. Adding a signal means writing a function and adding it to a list. ([`rules.ts`](src/lib/health/rules.ts))
- **"Old" isn't "abandoned".** A popular, dependency-free package with no advisories and no release in years is probably _finished_. The rules say so instead of penalising it.
- **Time is injected.** Every rule takes `now` as an argument, so evaluation is deterministic and the tests use a fixed clock.
- **Migration guides are curated, never generated.** Each links to a guide written by the replacement's or the package's own maintainers, checked by visiting it. A wrong guide is worse than none, and the same rule keeps loose keyword matches out of repo-report swap suggestions. ([`guides.ts`](src/lib/similar/guides.ts))
- **Storage sits behind interfaces.** `ReportStore` (and the guard, queue, and repository stores) has a Drizzle implementation (Neon over HTTP in production, embedded PGlite locally) and an in-memory one. One contract test suite per store runs against both, so the SQL path is tested without a database server. ([`store.test.ts`](src/lib/db/store.test.ts))

## Stack

Next.js 16 (App Router, Cache Components, Partial Prerendering) · React 19 · TypeScript · Tailwind CSS 4 · Drizzle ORM · Postgres (Neon in production, PGlite locally) · Vitest · Netlify

No UI or charting libraries. The sparkline is about 30 lines of SVG.

## Run it locally

No configuration needed. Without `DATABASE_URL`, the app runs an embedded Postgres (PGlite) in `.data/` and migrates it on start.

```sh
pnpm install
pnpm dev
```

Optionally copy `.env.example` to `.env.local` and set `GITHUB_TOKEN` (a token with no scopes is enough). That unlocks commit volume, issue flow, and contributor concentration, and raises GitHub's limit from 60 to 5,000 requests an hour.

| Command            | What it does                                               |
| ------------------ | ---------------------------------------------------------- |
| `pnpm test`        | Unit and contract tests (Vitest)                           |
| `pnpm check`       | Lint, typecheck, and test                                  |
| `pnpm build`       | Production build                                           |
| `pnpm db:generate` | Generate a migration after changing `src/lib/db/schema.ts` |
| `pnpm db:migrate`  | Apply migrations to `DATABASE_URL`                         |

## Deploy (free)

1. Push to GitHub and import the repo in Netlify. It detects Next.js; `netlify.toml` sets the build.
2. Add a database: either enable **Netlify DB** (which provisions Neon and sets `NETLIFY_DATABASE_URL`), or create a free [Neon](https://neon.tech) project and set `DATABASE_URL`.
3. Set `GITHUB_TOKEN`. Netlify's shared IPs hit GitHub's anonymous limit quickly without one.
4. Set `CRON_SECRET` to any long random string. The scheduled function in `netlify/functions/drain-queue.mts` uses it to drain the refresh queue and pre-warm popular packages every five minutes.

Migrations run during the build whenever a database URL is present.

## Project layout

```
src/
  app/                  routes: home, /package/[...name], /compare, /repo/[owner]/[name],
                        /about, /api/search, /api/queue/{pump,drain}
  components/           UI; report/ and repo/ hold each report's building blocks
  lib/
    http.ts             the one place that talks to the network
    npm/ github/ osv/   one client per upstream API, each with a pure mapper
    health/             signals → findings → verdict (pure, deterministic)
    db/                 schema; report, guard, queue, and repo stores (Drizzle + memory)
    guard/              who may spend upstream requests, and when (pure policy + wiring)
    queue/              the refresh queue's worker, pre-warming, and job
    repo/               manifests → dependencies → repository report
    report/             collection, the caching read path, Next cache wiring
    similar/            curated alternatives, keyword fallback, migration guides
netlify/functions/      the five-minute scheduled drain
drizzle/                generated SQL migrations
```

Commits follow [Conventional Commits](https://www.conventionalcommits.org), one logical change each.
