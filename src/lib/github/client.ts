import { fetchJsonOrNull } from "@/lib/http";
import type { GitHubRepoRef } from "./repo-url";

const API = "https://api.github.com";
const DAY_MS = 86_400_000;
const ACTIVITY_WINDOW_DAYS = 90;

/** Repository signals. Fields that need GraphQL (and so a token) are null without one. */
export interface GitHubRepo {
  fullName: string;
  url: string;
  stars: number;
  archived: boolean;
  pushedAt: string;
  openIssues: number;
  commitsLastYear: number | null;
  issuesOpened90d: number | null;
  issuesClosed90d: number | null;
  /** Distinct human authors across the last (up to 100) commits of the past year. */
  recentAuthors: number | null;
  /** Share of those commits written by the single most active author, 0–1. */
  topAuthorShare: number | null;
}

// ── GraphQL (token present) ──────────────────────────────────────────────────

const QUERY = /* GraphQL */ `
  query Repo(
    $owner: String!
    $name: String!
    $since: GitTimestamp!
    $opened: String!
    $closed: String!
  ) {
    repository(owner: $owner, name: $name) {
      nameWithOwner
      url
      stargazerCount
      isArchived
      pushedAt
      issues(states: OPEN) {
        totalCount
      }
      defaultBranchRef {
        target {
          ... on Commit {
            history(since: $since, first: 100) {
              totalCount
              nodes {
                author {
                  name
                  email
                  user {
                    login
                  }
                }
              }
            }
          }
        }
      }
    }
    opened: search(query: $opened, type: ISSUE) {
      issueCount
    }
    closed: search(query: $closed, type: ISSUE) {
      issueCount
    }
  }
`;

interface CommitAuthor {
  name: string | null;
  email: string | null;
  user: { login: string } | null;
}

export interface GraphQLResponse {
  data?: {
    repository: {
      nameWithOwner: string;
      url: string;
      stargazerCount: number;
      isArchived: boolean;
      pushedAt: string;
      issues: { totalCount: number };
      defaultBranchRef: {
        target: { history?: { totalCount: number; nodes: { author: CommitAuthor | null }[] } };
      } | null;
    } | null;
    opened: { issueCount: number };
    closed: { issueCount: number };
  };
}

const isBot = (id: string) => id.includes("[bot]") || id.endsWith("-bot");

/** Who wrote each commit, by the most stable identity available, bots excluded. */
export function authorShares(authors: (CommitAuthor | null)[]): {
  recentAuthors: number;
  topAuthorShare: number | null;
} {
  const counts = new Map<string, number>();
  for (const author of authors) {
    const id = author?.user?.login ?? author?.email ?? author?.name;
    if (!id || isBot(id)) continue;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const total = [...counts.values()].reduce((sum, n) => sum + n, 0);
  const top = Math.max(0, ...counts.values());
  return { recentAuthors: counts.size, topAuthorShare: total === 0 ? null : top / total };
}

export function fromGraphQL(response: GraphQLResponse): GitHubRepo | null {
  const repo = response.data?.repository;
  if (!repo || !response.data) return null;
  const history = repo.defaultBranchRef?.target.history;

  return {
    fullName: repo.nameWithOwner,
    url: repo.url,
    stars: repo.stargazerCount,
    archived: repo.isArchived,
    pushedAt: repo.pushedAt,
    openIssues: repo.issues.totalCount,
    commitsLastYear: history?.totalCount ?? null,
    issuesOpened90d: response.data.opened.issueCount,
    issuesClosed90d: response.data.closed.issueCount,
    ...(history
      ? authorShares(history.nodes.map((n) => n.author))
      : { recentAuthors: null, topAuthorShare: null }),
  };
}

async function fetchViaGraphQL(ref: GitHubRepoRef, token: string, now: Date) {
  const day = (daysAgo: number) =>
    new Date(now.getTime() - daysAgo * DAY_MS).toISOString().slice(0, 10);
  const slug = `repo:${ref.owner}/${ref.repo} is:issue`;

  const response = await fetchJsonOrNull<GraphQLResponse>(`${API}/graphql`, {
    method: "POST",
    headers: { authorization: `bearer ${token}` },
    body: {
      query: QUERY,
      variables: {
        owner: ref.owner,
        name: ref.repo,
        since: new Date(now.getTime() - 365 * DAY_MS).toISOString(),
        opened: `${slug} created:>=${day(ACTIVITY_WINDOW_DAYS)}`,
        closed: `${slug} closed:>=${day(ACTIVITY_WINDOW_DAYS)}`,
      },
    },
  });
  return response ? fromGraphQL(response) : null;
}

// ── REST (no token: 60 requests/hour, fewer signals) ─────────────────────────

export interface RestRepo {
  full_name: string;
  html_url: string;
  stargazers_count: number;
  archived: boolean;
  pushed_at: string;
  /** Includes open pull requests; REST has no cheap issues-only count. */
  open_issues_count: number;
}

export function fromRest(repo: RestRepo): GitHubRepo {
  return {
    fullName: repo.full_name,
    url: repo.html_url,
    stars: repo.stargazers_count,
    archived: repo.archived,
    pushedAt: repo.pushed_at,
    openIssues: repo.open_issues_count,
    commitsLastYear: null,
    issuesOpened90d: null,
    issuesClosed90d: null,
    recentAuthors: null,
    topAuthorShare: null,
  };
}

async function fetchViaRest(ref: GitHubRepoRef) {
  const repo = await fetchJsonOrNull<RestRepo>(`${API}/repos/${ref.owner}/${ref.repo}`);
  return repo ? fromRest(repo) : null;
}

export async function fetchGitHubRepo(
  ref: GitHubRepoRef,
  { token, now }: { token?: string; now: Date },
): Promise<GitHubRepo | null> {
  return token ? fetchViaGraphQL(ref, token, now) : fetchViaRest(ref);
}
