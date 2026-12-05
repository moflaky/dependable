import { describe, expect, it } from "vitest";
import {
  authorShares,
  fromGraphQL,
  fromRest,
  RateLimitedError,
  type GraphQLResponse,
} from "./client";

const author = (login: string) => ({ name: login, email: null, user: { login } });

describe("authorShares", () => {
  it("counts distinct humans and the top author's share", () => {
    const result = authorShares([author("a"), author("a"), author("a"), author("b"), null]);
    expect(result).toEqual({ recentAuthors: 2, topAuthorShare: 0.75 });
  });

  it("ignores bots and falls back to email for unlinked authors", () => {
    const result = authorShares([
      author("renovate[bot]"),
      { name: "X", email: "x@example.com", user: null },
      author("dependabot-bot"),
    ]);
    expect(result).toEqual({ recentAuthors: 1, topAuthorShare: 1 });
  });

  it("has no share when there are no human commits", () => {
    expect(authorShares([])).toEqual({ recentAuthors: 0, topAuthorShare: null });
  });
});

describe("fromGraphQL", () => {
  const now = new Date("2026-12-05T00:00:00Z");
  const response: GraphQLResponse = {
    data: {
      repository: {
        nameWithOwner: "o/r",
        url: "https://github.com/o/r",
        stargazerCount: 10,
        isArchived: false,
        pushedAt: "2026-11-01T00:00:00Z",
        issues: { totalCount: 4 },
        recentIssues: {
          nodes: [
            { createdAt: "2026-12-01T00:00:00Z" },
            { createdAt: "2026-10-01T00:00:00Z" },
            { createdAt: "2026-01-01T00:00:00Z" },
          ],
        },
        recentlyClosed: {
          nodes: [
            { closedAt: "2026-11-20T00:00:00Z", updatedAt: "2026-11-20T00:00:00Z" },
            { closedAt: "2025-01-01T00:00:00Z", updatedAt: "2026-11-10T00:00:00Z" },
          ],
        },
        defaultBranchRef: {
          target: { history: { totalCount: 120, nodes: [{ author: author("a") }] } },
        },
      },
    },
  };

  it("maps every signal", () => {
    expect(fromGraphQL(response, now)).toEqual({
      fullName: "o/r",
      url: "https://github.com/o/r",
      stars: 10,
      archived: false,
      pushedAt: "2026-11-01T00:00:00Z",
      openIssues: 4,
      commitsLastYear: 120,
      issuesOpened90d: 2,
      issuesClosed90d: 1,
      recentAuthors: 1,
      topAuthorShare: 1,
    });
  });

  it("returns null for a missing repository", () => {
    expect(fromGraphQL({ data: { repository: null } }, now)).toBeNull();
  });
});

describe("fromRest", () => {
  it("leaves GraphQL-only signals empty", () => {
    const repo = fromRest({
      full_name: "o/r",
      html_url: "https://github.com/o/r",
      stargazers_count: 1,
      archived: true,
      pushed_at: "2020-01-01T00:00:00Z",
      open_issues_count: 3,
    });
    expect(repo.archived).toBe(true);
    expect(repo.commitsLastYear).toBeNull();
    expect(repo.topAuthorShare).toBeNull();
  });
});

describe("fromGraphQL rate limits", () => {
  it("throws when GitHub reports the budget is spent", () => {
    const response: GraphQLResponse = {
      errors: [{ type: "RATE_LIMITED", message: "API rate limit exceeded" }],
    };
    expect(() => fromGraphQL(response, new Date())).toThrow(RateLimitedError);
  });
});
