# dependable

**Should you depend on it?** Check an npm package (or a whole repo) before you trust it.

![The report for zod: "Looks dependable", one concern about a single main author, headline stats, a year of weekly downloads, and other schema validators to compare against](docs/report.jpg)

## Why this exists

Before I add a dependency I'm supposed to do the same five things every time. Check npm for the last release. Check GitHub to see if anyone's still merging anything. Look at the issues tab. Look up advisories. Check the license. Maybe squint at the download trend. Five tabs, every time. And if I'm honest, most of the time I skipped all of it and just ran `npm install`.

So this does that check in one place and gives you a straight answer:

- **Looks dependable**: no red flags.
- **Use with care**: two or more things worth knowing before you commit.
- **Think twice**: something serious. Deprecated, archived, no license, or a high-severity vulnerability.

Every verdict shows its work. You get the answer up top and the reasons underneath, so you can disagree with it.

## What you can do with it

- **Check a package.** `/package/zod`. Verdict, the concerns, the numbers that matter, a year of downloads, and alternatives in the same category.
- **Compare a few.** `/compare?p=moment&p=dayjs&p=date-fns`. Up to four side by side, with suggestions for what else to throw in.
- **Check a whole repo.** Paste a GitHub URL (or just `owner/repo`) into the search box. It reads every `package.json` in the repo, monorepo workspaces included, and leads with the dependencies that need attention, each with its main problem, something to compare it against, and a migration guide when a real one exists.
- **Track the stuff you care about.** Hit **Track** on any package or repo, and `/tracked` shows you all of them plus what changed since you last looked. "Got worse since you looked 3 days ago: har-validator." No account. Track a few and it rolls them up: how much of it all looks dependable, what to fix first, and what's behind a major.

![The repository report for request/request: 13 of 40 dependencies need a closer look, led by deprecated and archived packages](docs/repo-report.jpg)

## How a report gets built

The npm registry goes first, because it tells me the latest version and where the repo lives. Then four things run in parallel:

| Source            | What I get from it                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------ |
| npm registry      | releases, deprecation, license, dependency count, provenance, size                                     |
| npm downloads API | a year of daily downloads, bucketed into weeks                                                         |
| GitHub (GraphQL)  | stars, archived or not, commits this year, who wrote them, issues opened vs closed in the last 90 days |
| OSV               | known vulnerabilities in the latest version                                                            |

Then a list of rules runs over those signals. Each rule is a pure function that answers one question ("is it deprecated?", "does one person write all the commits?") and returns at most one finding. Any bad finding means **Think twice**. Two or more warnings means **Use with care**. Adding a new check is writing a function and adding it to the list ([`rules.ts`](src/lib/health/rules.ts)).

A couple of rules I'm happy with:

- **"Old" isn't the same as "abandoned".** A hugely popular package with no dependencies, no advisories and no release in years is probably just _finished_. The rules say that instead of punishing it.
- **Deprecated wins, every time.** `request` still gets millions of downloads a week, and it doesn't matter: it's deprecated, so it's **Think twice**, and a repo report that depends on it leads with it.

## Why it's fast

There are three layers, and you only go further down when the one above misses:

```
Next.js "use cache"   per package, 1 hour   ── hit ──▶ done
Postgres              per package, 6 hours  ── hit ──▶ evaluate ──▶ done
npm · GitHub · OSV    only when both miss
```

Pages use Partial Prerendering, so the shell comes straight off the CDN and the report streams into it. On a production build the shell's first byte shows up in about 30 ms, a cached report in about 60 ms, and a completely cold report (all four sources) in about 0.6 s.

The thing I'd point at first: **I never store the verdict.** Postgres keeps the raw signals and the verdict gets recomputed on every read. So if I tweak a rule, every stored report is instantly using the new rule, and nothing has to be refetched.

If the upstream APIs are down or rate-limiting me, you get the last good report with a note saying it's out of date, not an error page. If the database is down, the app keeps working without it.

## Not getting rate limited

This was the real problem to solve. Everything runs on free public APIs, and a single repo report can mean 150 packages. If I just fetched everything on demand, one popular repo (or one bored bot) would burn through GitHub's hourly limit and break the site for everyone. So going upstream is treated like spending a shared budget:

```
page view ──▶ stored and fresh? ── yes ──▶ serve it (free)
                 │ no
                 ▼
            allowed to fetch?   (30 uncached reports per visitor per 10 min,
                 │               and GitHub has budget left)
         yes ──▶ fetch now      no ──▶ serve the stale copy, or "checking…"
                                         and drop it in the refresh queue
```

How that actually works:

- **Visitors are counted in Postgres, not memory.** Serverless instances don't share memory, so an in-memory rate limiter would limit nothing. Counts are keyed by a truncated hash of the IP. I never store the address itself ([`guard/`](src/lib/guard)).
- **GitHub tells me how much budget is left,** in headers on every response, so I save that reading. When GraphQL runs low it falls back to REST, which has its own separate budget. When both are low it stops and serves what's stored. Background jobs stop way earlier (1,500 left) than real people do (200 left), so a busy queue never locks a person out ([`policy.ts`](src/lib/guard/policy.ts)).
- **There's a refresh queue.** One row per package, no matter how many people ask for it. Workers claim jobs with `DELETE … FOR UPDATE SKIP LOCKED … RETURNING`, so two of them can run at once without double-fetching anything. They finish inside a deadline and put failures back with an attempt count ([`drain.ts`](src/lib/queue/drain.ts)).
- **Who drains it:** any page that's waiting on it, plus a Netlify scheduled function every hour. The scheduled run also pre-warms popular packages shortly before they'd go stale, so the first person to look at one usually gets a cached page.
- **Hourly, so the database can sleep.** Neon's free database sleeps after five idle minutes and only counts compute while it's awake. A run every five minutes never lets it sleep, which adds up to more than the free month allows. Pre-warming asks only for names and fetch times, not the stored signals: those are most of a row, and transfer is metered too.
- **npm's downloads API turned out to be the strictest one.** It started returning 429s during my first big repo test. Now each queue batch asks for every package's downloads in a single bulk request.
- **Issue counts don't use GitHub search.** Search has its own limit of 30 requests a minute. I read the newest 100 issues inside the same GraphQL query instead, and for really busy repos I extrapolate the count over 90 days ([`issue-window.ts`](src/lib/github/issue-window.ts)).

A gotcha worth writing down: my first version drained the queue with Next's `after()`, called while the page was rendering. With Cache Components turned on, that work runs inside the prerender's context, where `fetch` gets rejected, so the queued packages just silently failed. Pages that are waiting now call a small `/api/queue/pump` route instead, which is rate-limited per visitor and can only work through what's already queued.

## Repo reports, and noticing changes

A repo report never fetches packages while the page renders. It reads the repo's dependency list, looks up every package in one batched query, and queues anything missing or stale. So a 150-dependency repo costs about the same to open as a 5-dependency one, and the page fills itself in as the queue catches up. Cold, `request/request` (40 dependencies) goes from nothing to fully checked in under 30 seconds.

Reading the repo costs two or three GitHub API calls (the repo, the branch, and the file tree for monorepos). The `package.json` files themselves come from `raw.githubusercontent.com`, which doesn't count against the API budget. Workspaces come from `package.json` and `pnpm-workspace.yaml`. I skip example, fixture and test workspaces, because their dependencies aren't really the project's.

Once a repo has been read, I keep GitHub's ETag for its branch. Next time, I ask "has this changed?" with `If-None-Match`. An unchanged repo answers `304 Not Modified` with no body, and GitHub doesn't charge those against the rate limit (I checked: three checks in a row and the remaining budget didn't move). So the page can say _"checked against GitHub 2 minutes ago"_ basically for free. It only re-reads the repo when the branch actually moved, and when the dependency list changed, it shows you exactly what: added, removed, or version ranges bumped, with a link to GitHub's compare view.

There's a subtle part. "Your `package.json` didn't change" isn't the same as "your report didn't change." A package can get deprecated, archived, or hit with a CVE while your repo sits completely still. The package side covers that, because every package refreshes on its own schedule regardless of which repos use it.

## Tracking without accounts

I wanted "these are my 5 repos, tell me if anything went bad" without building logins and without holding anybody's personal data. So the tracked list lives in **your browser** (localStorage). The server never knows who tracks what.

- Up to 25 packages and repos.
- Each one remembers what you saw last time you looked at it: the verdicts, plus the commit for repos. The dashboard compares against that, so you get "got worse since you looked 3 days ago", "improved", "new commits, nothing changed", or just "no changes".
- `/tracked` sends the list in a POST body (so it stays out of URLs and logs), gets a small status for each item, and doesn't store anything.
- Want it on another device? **Copy a link to this list.** The list rides in the URL's `#fragment`, which browsers never send to the server.

### The roll-up

Once you track more than one thing, the per-item list stops answering the real question, which is "how's my stuff doing, overall, and what do I fix first?" So the top of `/tracked` adds it all up:

![The tracked dashboard: 87% of 157 unique packages look dependable, 20 need a look, 59 are behind a major, a verdict bar per repository, and a fix-first list led by har-validator](docs/tracked.jpg)

- **Every package counts once.** express and request share a bunch of dependencies, and a package you track on its own might also be in one of your repos. The totals dedupe by name, so "157 unique packages" really means 157.
- **No average score.** I thought about it, but averaging "Think twice" and "Looks dependable" doesn't mean anything. "87% of your dependencies look dependable" says the same thing honestly.
- **Fix these first** is the flagged packages across everything, Think twice before Use with care, then the ones most of your repos use, runtime before dev.
- **Behind a major** is the "how many upgrades am I sitting on" number: your `package.json` range can't install the latest major (`^14.1.1` when nyc is on 18). I wrote a small range reader for this instead of pulling in `semver`. It handles `^`, `~`, `1.x`, comparators, hyphen ranges and `||`, treats each `0.minor` like its own major, and anything it can't read counts as _not_ behind. A wrong "upgrade available" is worse than a missed one.
- **The trend** is "need a look" over the last month. It's stored in your browser too, one row per day with just the counts (no package names), and it only shows up after three days so a single dot doesn't pretend to be a trend.

All of that is one pure function ([`rollup.ts`](src/lib/tracking/rollup.ts)) over the same statuses the list already fetches, so it's unit-tested like everything else and costs nothing extra upstream.

The trade-off is that I can't email you when something changes, because that would mean storing your email. That's where Dependabot still wins, and it's fine. This is the "glance at my side projects" version.

## Curated on purpose

- **Alternatives** come from about 40 hand-made groups (schema validators, date libraries, HTTP clients, ORMs, test runners…). For packages outside those, there's a keyword-search fallback with strict filters, but it only shows up as "similar packages" on a package page. It never appears as a "you should switch to this" suggestion in a repo report, because the first time I let it, it suggested a wasm coverage binary as a replacement for codecov.
- **Migration guides** are a short list I checked by hand. Every one is written by the replacement's or the package's own maintainers (Vitest's Jest guide, Testing Library's Enzyme guide, the request maintainers' list of alternatives, and so on), and I opened each link before adding it. Nothing is generated. A wrong migration guide is worse than none.

## Stack

Next.js 16 (App Router, Cache Components, Partial Prerendering) · React 19 · TypeScript · Tailwind CSS 4 · Drizzle ORM · Postgres (Neon in production, PGlite locally) · Vitest · Netlify

The look is supposed to be an inspection report, not a dashboard: warm paper and ink, Newsreader for headlines and figures, Public Sans for text, IBM Plex Mono only for package names and versions. Sections are numbered and separated by rules instead of cards, and color only ever means a verdict or a link. The verdict sits in a double-ruled box like a stamp. The reasoning is written down in [`.impeccable.md`](.impeccable.md), so new UI follows the same rules.

No UI kit and no chart library. The sparkline is about 40 lines of SVG; it's one line, it didn't need a dependency. (Kind of the whole point of the site.)

A few other things that make it easier to work on:

- **Time is injected.** Rules take `now` as an argument, so the tests run on a fixed clock and evaluation is deterministic.
- **Storage is behind interfaces.** Reports, rate-limit counters, the queue and repo manifests each have a Drizzle version and an in-memory version, and one contract test suite per store runs against both. So the real SQL gets tested against embedded Postgres, with no database server needed.
- **Everything that touches the network goes through one file** ([`http.ts`](src/lib/http.ts)): same timeouts, same user agent, same error shape everywhere.

## Run it locally

No config needed. Without `DATABASE_URL`, it runs an embedded Postgres (PGlite) in `.data/` and migrates it on start.

```sh
pnpm install
pnpm dev
```

It works without a GitHub token, but get one. Copy `.env.example` to `.env.local` and set `GITHUB_TOKEN` (no scopes needed). That unlocks commits, issue flow and contributor data, and takes GitHub from 60 requests an hour to 5,000.

| Command            | What it does                                        |
| ------------------ | --------------------------------------------------- |
| `pnpm test`        | unit and contract tests (Vitest)                    |
| `pnpm check`       | lint, typecheck, test                               |
| `pnpm build`       | production build                                    |
| `pnpm db:generate` | new migration after changing `src/lib/db/schema.ts` |
| `pnpm db:migrate`  | apply migrations to `DATABASE_URL`                  |

If you pull new migrations while `pnpm dev` is running, restart it. The local database connection is opened once per process.

## Deploy it (free)

1. Push to GitHub and import the repo into Netlify. It figures out it's Next.js; `netlify.toml` handles the build.
2. Add a database: turn on **Netlify DB** (it provisions Neon and sets `NETLIFY_DATABASE_URL`), or make a free [Neon](https://neon.tech) project and set `DATABASE_URL`.
3. Set `GITHUB_TOKEN`. Netlify's shared IPs run through GitHub's anonymous limit fast.
4. Set `CRON_SECRET` to any long random string. The scheduled function in `netlify/functions/drain-queue.mts` uses it to drain the queue every hour.

Migrations run during the build whenever there's a database URL.

## Where things live

```
src/
  app/                  pages: home, /package/[...name], /compare, /repo/[owner]/[name],
                        /tracked, /about, plus /api/search, /api/tracked, /api/queue/{pump,drain}
  components/           UI; report/, repo/ and tracking/ hold each feature's pieces
  lib/
    http.ts             the one place that talks to the network
    npm/ github/ osv/   one client per upstream API, each with a pure mapper
    health/             signals → findings → verdict (pure, deterministic)
    report/             gathering signals, the caching read path, Next cache wiring
    guard/              who gets to spend upstream requests, and when
    queue/              the refresh queue's worker, pre-warming, the job
    repo/               manifests → dependencies → repo report, change detection
    tracking/           the browser-side tracked list and its statuses
    similar/            curated alternatives, keyword fallback, migration guides
    db/                 schema, plus a Drizzle and an in-memory version of every store
netlify/functions/      the hourly scheduled drain
drizzle/                generated SQL migrations
```

Commits follow [Conventional Commits](https://www.conventionalcommits.org), one logical change each, so `git log` reads like a build diary. What I'd build next is in [docs/roadmap.md](docs/roadmap.md).
