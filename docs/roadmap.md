# Roadmap

Ideas worth building next. Not commitments.

## Repository health report

Paste a public GitHub repo URL and get one report on every dependency it uses.

**Why it's different from Dependabot.** Dependabot answers "is there a newer version?" and "is this
version vulnerable?". This answers "should you still be depending on this at all?": deprecated,
abandoned, single-maintainer, or shrinking packages, and what to switch to.

**Shape of it**

- `/repo/{owner}/{name}`: read `package.json` from the default branch (and workspace `package.json`
  files in monorepos), split `dependencies` from `devDependencies`.
- Run every package through the existing `getReport`. Reports are already cached per package in
  Postgres, so popular dependencies cost nothing after the first repo that uses them.
- Lead with what needs attention: packages rated _Think twice_, then _Use with care_, each with its
  main concern. Healthy ones collapse into a count.
- For each flagged package, suggest a replacement from `getSimilar`, linking to the existing
  compare page.

**Migration guides.** Where a project publishes a guide for switching (e.g. moment → dayjs or
date-fns), link it next to the suggestion. Keep these as curated links on the alternative groups.
Only link real, published guides; never generate one.

**Things to work out first**

- Rate limits: a repo with 80 dependencies means 80 reports on a cold cache. Needs a concurrency
  cap (the `p-limit` pattern), streaming results in as they finish, and a GitHub token.
- Lockfiles: `package.json` ranges are enough for a first version; resolving exact versions from
  `pnpm-lock.yaml` / `package-lock.json` would make the vulnerability check exact.
- Private repos are out of scope (no auth).
