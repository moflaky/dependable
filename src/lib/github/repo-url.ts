export interface GitHubRepoRef {
  owner: string;
  repo: string;
}

type RepositoryField = string | { url?: string } | null | undefined;

const GITHUB_URL = /github\.com[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/#?].*)?$/i;
const SHORTHAND = /^(?:github:)?([\w.-]+)\/([\w.-]+)$/;

/**
 * Pulls `owner/repo` out of the many shapes package.json `repository` takes:
 * `git+https://github.com/a/b.git`, `git@github.com:a/b.git`, `github:a/b`, `a/b`, `{ url }`.
 * Returns null for anything not hosted on GitHub.
 */
export function parseGitHubRepo(repository: RepositoryField): GitHubRepoRef | null {
  const raw = typeof repository === "string" ? repository : repository?.url;
  if (!raw) return null;

  const match = raw.trim().match(GITHUB_URL) ?? raw.trim().match(SHORTHAND);
  if (!match) return null;

  const [, owner, repo] = match;
  return { owner, repo };
}
