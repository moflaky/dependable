import { fetchJsonOrNull } from "@/lib/http";
import { countInWindow, PAGE_SIZE } from "./issue-window";
import type { GitHubRepoRef } from "./repo-url";

const API = "https://api.github.com";
const DAY_MS = 86_400_000;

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
  query Repo($owner: String!, $name: String!, $since: GitTimestamp!) {
    repository(owner: $owner, name: $name) {
      nameWithOwner
      url
      stargazerCount
      isArchived
      pushedAt
      issues(states: OPEN) {
        totalCount
      }
      recentIssues: issues(first: ${PAGE_SIZE}, orderBy: { field: CREATED_AT, direction: DESC }) {
        nodes {
          createdAt
        }
      }
      recentlyClosed: issues(
        first: ${PAGE_SIZE}
        states: CLOSED
        orderBy: { field: UPDATED_AT, direction: DESC }
      ) {
        nodes {
          closedAt
          updatedAt
        }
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
      recentIssues: { nodes: { createdAt: string }[] };
      recentlyClosed: { nodes: { closedAt: string | null; updatedAt: string }[] };
      defaultBranchRef: {
        target: { history?: { totalCount: number; nodes: { author: CommitAuthor | null }[] } };
      } | null;
    } | null;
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

export function fromGraphQL(response: GraphQLResponse, now: Date): GitHubRepo | null {
  const repo = response.data?.repository;
  if (!repo) return null;
  const created = repo.recentIssues.nodes.map((n) => n.createdAt);
  const closed = repo.recentlyClosed.nodes;
  const history = repo.defaultBranchRef?.target.history;

  return {
    fullName: repo.nameWithOwner,
    url: repo.url,
    stars: repo.stargazerCount,
    archived: repo.isArchived,
    pushedAt: repo.pushedAt,
    openIssues: repo.issues.totalCount,
    commitsLastYear: history?.totalCount ?? null,
    issuesOpened90d: countInWindow(created, created, now).count,
    issuesClosed90d: countInWindow(
      closed.map((n) => n.closedAt),
      closed.map((n) => n.updatedAt),
      now,
    ).count,
    ...(history
      ? authorShares(history.nodes.map((n) => n.author))
      : { recentAuthors: null, topAuthorShare: null }),
  };
}

async function fetchViaGraphQL(ref: GitHubRepoRef, token: string, now: Date) {
  const response = await fetchJsonOrNull<GraphQLResponse>(`${API}/graphql`, {
    method: "POST",
    headers: { authorization: `bearer ${token}` },
    body: {
      query: QUERY,
      variables: {
        owner: ref.owner,
        name: ref.repo,
        since: new Date(now.getTime() - 365 * DAY_MS).toISOString(),
      },
    },
  });
  return response ? fromGraphQL(response, now) : null;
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
