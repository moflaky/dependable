import { describe, expect, it } from "vitest";
import { parseGitHubRepo } from "./repo-url";

describe("parseGitHubRepo", () => {
  it.each([
    ["git+https://github.com/colinhacks/zod.git", "colinhacks", "zod"],
    ["https://github.com/TanStack/query", "TanStack", "query"],
    ["git@github.com:lodash/lodash.git", "lodash", "lodash"],
    ["git://github.com/request/request.git", "request", "request"],
    ["https://github.com/vercel/next.js/tree/canary/packages/next", "vercel", "next.js"],
    ["github:sindresorhus/ky", "sindresorhus", "ky"],
    ["expressjs/express", "expressjs", "express"],
  ])("parses %s", (input, owner, repo) => {
    expect(parseGitHubRepo(input)).toEqual({ owner, repo });
  });

  it("reads the url from an object", () => {
    expect(parseGitHubRepo({ url: "https://github.com/a/b.git" })).toEqual({
      owner: "a",
      repo: "b",
    });
  });

  it.each([undefined, null, "", "https://gitlab.com/a/b", "bitbucket:a/b", {}])(
    "returns null for %j",
    (input) => expect(parseGitHubRepo(input)).toBeNull(),
  );
});
