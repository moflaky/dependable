# dependable

**Should you depend on it?** Check any npm package before you install it. You get maintenance, security, and adoption boiled down to one plain verdict, with every reason listed underneath.

![The report for zod: a "Looks dependable" verdict, headline stats, a year of weekly downloads, and the findings behind the verdict](docs/report.jpg)

## The problem

Before adding a dependency, a careful engineer opens five tabs: the npm page for the last release, GitHub for commits and issues, an advisory database for vulnerabilities, the license, and download trends. Most people skip it. dependable does that check in one request and answers in a sentence:

- **Looks dependable**: no red flags.
- **Use with care**: two or more things worth knowing.
- **Think twice**: something serious, such as deprecation, an archived repo, no license, or a high-severity vulnerability.

It also compares up to four alternatives side by side (`/compare?p=moment&p=dayjs&p=date-fns`).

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

Measured on a production build: the shell's first byte arrives in about 30 ms, a cold report with all four sources takes about 0.6 s, and a cached report about 60 ms.

### Decisions worth reading

- **Health is never stored.** Postgres holds raw _signals_; the verdict is recomputed from them on every read. Improving a rule fixes every stored report at once, with no refetching. ([`load-report.ts`](src/lib/report/load-report.ts))
- **Stale-while-error.** If the upstream APIs fail or rate-limit, the last good report is served and labelled as out of date instead of an error page. If the database is down, the app keeps working without it. Concurrent requests for the same package share one upstream fetch.
- **Failures are not silent.** If the vulnerability lookup fails, the refresh fails. A report that quietly skipped OSV would claim "no known vulnerabilities", which is worse than no report. ([`collect.ts`](src/lib/report/collect.ts))
- **Rules are open for extension.** Each rule is a pure function that answers one question and returns at most one finding. Adding a signal means writing a function and adding it to a list. ([`rules.ts`](src/lib/health/rules.ts))
- **"Old" isn't "abandoned".** A popular, dependency-free package with no advisories and no release in years is probably _finished_. The rules say so instead of penalising it.
- **Time is injected.** Every rule takes `now` as an argument, so evaluation is deterministic and the tests use a fixed clock.
- **Storage sits behind an interface.** `ReportStore` has a Drizzle implementation (Neon over HTTP in production, embedded PGlite locally) and an in-memory one. A single contract test suite runs against both, so the SQL path is tested without a database server. ([`store.test.ts`](src/lib/db/store.test.ts))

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

Migrations run during the build whenever a database URL is present.

## Project layout

```
src/
  app/                  routes: home, /package/[...name], /compare, /about, /api/search
  components/           UI; report/ holds the report building blocks
  lib/
    http.ts             the one place that talks to the network
    npm/ github/ osv/   one client per upstream API, each with a pure mapper
    health/             signals → findings → verdict (pure, deterministic)
    db/                 schema, ReportStore interface, Drizzle and memory stores
    report/             collection, the caching read path, Next cache wiring
drizzle/                generated SQL migrations
```

Commits follow [Conventional Commits](https://www.conventionalcommits.org), one logical change each.
