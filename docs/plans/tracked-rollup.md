# Plan: a roll-up on the tracked dashboard

Status: shipped on `feat/tracking`. Two changes from the plan while building it: "fix first"
ranks by severity before how widely a package is used, and long lists expand in place (repository
reports don't show version ranges, so pointing there for the rest wasn't honest).

## The idea

`/tracked` lists items one by one. Once someone tracks a few repos, the useful question is
across all of them: "how healthy is my stuff, overall, and what do I fix first?" Add a roll-up
section above the lists that answers that, without adding accounts or storing anything server-side.

## What goes in it

1. **Headline numbers** (four metric tiles)
   - **Looks dependable %**: across the _unique_ dependencies of every tracked repo, plus tracked
     packages. Deduped by name, because express and request share half their tree. A share, not
     an "average verdict"; averaging three labels doesn't mean anything.
   - **Need a look**: count of Think twice plus Use with care, split in the subtitle.
   - **Behind a major**: dependencies whose declared range can't install the latest major
     (`^2.3.0` when latest is `3.1.0`). This is the "upgrades possible" number. It's honest about
     what it is: a range check, not a lockfile check.
   - **Since last visit**: net worse/better across everything, reusing `sinceLastVisit`.
2. **Verdict mix by repository**: one stacked bar per repo, plus an "all tracked" bar on top.
   Still-checking deps shown as a count, not as a segment.
3. **Trend**: "need a look" over the last 30 days. See "Where history lives".
4. **Fix these first**: flagged packages ranked by how many tracked repos use them, then by
   severity. One line each: verdict, main concern, and the range vs latest when behind a major.

## Data it needs

What `POST /api/tracked` already returns covers 1, 2 and most of 4: per-repo `verdicts` (name to
verdict) and counts, per-package verdict and concern. Missing:

- **Ranges and latest versions.** Add to the repo status, per dependency: `spec` (already on
  `RepoDependency`) and `latest` (from the stored package signals' npm data). Only for flagged or
  behind-a-major deps, to keep the response small.
- **Concern per dependency** in repo statuses (the first concern title), for the "fix first" list.

Then the roll-up is a pure function: `rollUp(statuses) -> { totals, perRepo, fixFirst }` in
`src/lib/tracking/rollup.ts`, unit-tested like `tracked.ts`.

### Behind a major, without a semver dependency

A small `src/lib/repo/range.ts`: parse the range's lowest major (`^2`, `~2.3`, `2.x`, `>=2 <4`,
`||` unions take the highest), compare with `latest`'s major. Anything unparseable (tags, `*`,
`latest`, URLs) counts as "not behind". Pre-1.0 ranges (`^0.x`) compare on the minor. Unit-test
the weird ones. Stay dependency-free; it's the site's whole point.

## Where history lives

Still no server storage. Keep a rolling snapshot list in localStorage
(`dependable:history:v1`): at most one entry per day, last 30 days, each entry
`{ day, healthy, caution, avoid }`. Totals only, no package names, so it's tiny and says nothing
about anybody. Written when the dashboard finishes loading (nothing pending). The trend appears
once there are at least 3 days of data; before that, say "the trend starts once you've visited a
few days".

Downside, said plainly in the UI: history is per browser, and a share link doesn't carry it.

## UI

- Section sits above "Repositories", only when there are 2 or more tracked items.
- Tiles, bars and the trend line are plain SVG and the existing tokens, like the sparkline. No
  chart library.
- The trend reuses the sparkline component if it fits; otherwise a sibling.
- Every number links or scrolls to the items behind it.

## Steps (small commits)

1. `feat(repo)`: range-vs-latest check, with tests.
2. `feat(tracking)`: add latest, ranges and first concern to repo statuses.
3. `feat(tracking)`: `rollUp` pure function, with tests (dedupe, pending, empty).
4. `feat(tracking)`: roll-up tiles and per-repo bars.
5. `feat(tracking)`: fix-first list.
6. `feat(tracking)`: local history and the trend line.
7. Verify on a production build with 3 repos and a few packages; update README and roadmap.

## Open questions, decided for now

- **Packages and repos mixed in totals?** Yes, deduped by name. A tracked package that's also a
  dependency of a tracked repo counts once.
- **Dev dependencies?** Counted, but "fix first" ranks prod deps above dev.
- **Score out of 100?** No. A made-up score invites arguing with the number; the percentage of
  dependable deps is already the honest version.
