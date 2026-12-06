# Roadmap

Ideas worth building next. Not commitments.

## Shipped

- **Repository health report** (`/repo/{owner}/{name}`): every npm dependency in a public
  repository, workspaces included, with what needs attention first, curated swaps, and published
  migration guides. Built on a refresh queue and per-visitor and GitHub-budget limits so it can't
  exhaust the upstream APIs. See the README's rate-limit section.
- **Tracking** (`/tracked`): follow up to 25 packages and repositories with no account. The list
  lives in the browser; the dashboard says what got worse or better since the last visit, and a
  share link moves the list between devices in the URL fragment. Repositories are re-checked with
  GitHub ETags, so an unchanged repository costs no rate limit, and a changed dependency list is
  shown as a diff.
- **The tracked roll-up**: across everything tracked, the share that looks dependable, what to fix
  first, what's behind a major, and a month-long trend kept in the browser. See
  [the plan](plans/tracked-rollup.md).

## Next

- **Lockfiles.** `package.json` ranges are enough to judge a dependency, but resolving exact
  versions from `pnpm-lock.yaml` / `package-lock.json` would make the vulnerability check exact
  for the version a repository actually installs.
- **More migration guides.** The list is small on purpose: every entry has to be a real guide
  from the replacement's or the package's own maintainers.
- **Transitive dependencies.** Reports cover what a repository declares, not what those packages
  pull in. Worth it only if it can stay inside the same request budget.
- **Private repositories** stay out of scope: they would need GitHub sign-in and per-user tokens.

## Later

- **Change notifications.** Emailing people when a tracked item gets worse would mean storing
  their email. Worth it only as an opt-in, and only if people ask.
