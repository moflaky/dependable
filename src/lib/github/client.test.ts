import { describe, expect, it } from "vitest";
import { authorShares, fromGraphQL, fromRest, type GraphQLResponse } from "./client";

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
  const response: GraphQLResponse = {
    data: {
      repository: {
        nameWithOwner: "o/r",
        url: "https://github.com/o/r",
        stargazerCount: 10,
        isArchived: false,
        pushedAt: "2026-11-01T00:00:00Z",
        issues: { totalCount: 4 },
        defaultBranchRef: {
          target: { history: { totalCount: 120, nodes: [{ author: author("a") }] } },
        },
      },
      opened: { issueCount: 8 },
      closed: { issueCount: 6 },
    },
  };

  it("maps every signal", () => {
    expect(fromGraphQL(response)).toEqual({
      fullName: "o/r",
      url: "https://github.com/o/r",
      stars: 10,
      archived: false,
      pushedAt: "2026-11-01T00:00:00Z",
      openIssues: 4,
      commitsLastYear: 120,
      issuesOpened90d: 8,
      issuesClosed90d: 6,
      recentAuthors: 1,
      topAuthorShare: 1,
    });
  });

  it("returns null for a missing repository", () => {
    expect(fromGraphQL({ data: { ...response.data!, repository: null } })).toBeNull();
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
