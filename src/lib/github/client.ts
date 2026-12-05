import { fetchJsonOrNull, HttpError } from "@/lib/http";
import { countInWindow, PAGE_SIZE } from "./issue-window";
import { readRateLimit, type RateLimitReading } from "./rate-limit";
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
  errors?: { type?: string; message: string }[];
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

/** GitHub reports an exhausted GraphQL budget inside a 200 response, not as a status code. */
export class RateLimitedError extends Error {
  constructor() {
    super("GitHub rate limit reached");
    this.name = "RateLimitedError";
  }
}

export function fromGraphQL(response: GraphQLResponse, now: Date): GitHubRepo | null {
  if (response.errors?.some((error) => error.type === "RATE_LIMITED")) throw new RateLimitedError();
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

type OnHeaders = (headers: Headers) => void;

async function fetchViaGraphQL(ref: GitHubRepoRef, token: string, now: Date, onHeaders: OnHeaders) {
  const response = await fetchJsonOrNull<GraphQLResponse>(`${API}/graphql`, {
    method: "POST",
    headers: { authorization: `bearer ${token}` },
    onHeaders,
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

async function fetchViaRest(ref: GitHubRepoRef, token: string | undefined, onHeaders: OnHeaders) {
  const repo = await fetchJsonOrNull<RestRepo>(`${API}/repos/${ref.owner}/${ref.repo}`, {
    headers: token ? { authorization: `bearer ${token}` } : {},
    onHeaders,
  });
  return repo ? fromRest(repo) : null;
}

// ── Choosing an API ──────────────────────────────────────────────────────────

/** GraphQL gives the full picture; REST is a separate budget with fewer signals. */
export type GitHubApi = "graphql" | "rest";

export interface GitHubOptions {
  token?: string;
  now: Date;
  /** Which API to try first. Callers switch to REST when the GraphQL budget runs low. */
  api?: GitHubApi;
  /** Called with every rate-limit reading GitHub sends back. */
  onRateLimit?: (reading: RateLimitReading) => void;
}

const isRateLimited = (error: unknown) =>
  error instanceof RateLimitedError ||
  (error instanceof HttpError && (error.status === 403 || error.status === 429));

export async function fetchGitHubRepo(
  ref: GitHubRepoRef,
  { token, now, api = "graphql", onRateLimit }: GitHubOptions,
): Promise<GitHubRepo | null> {
  const onHeaders = (headers: Headers) => {
    const reading = readRateLimit(headers);
    if (reading) onRateLimit?.(reading);
  };

  if (!token || api === "rest") return fetchViaRest(ref, token, onHeaders);
  try {
    return await fetchViaGraphQL(ref, token, now, onHeaders);
  } catch (error) {
    // Out of GraphQL budget: a thinner report from REST beats no report.
    if (isRateLimited(error)) return fetchViaRest(ref, token, onHeaders);
    throw error;
  }
}
