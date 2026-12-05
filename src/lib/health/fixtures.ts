import type { GitHubRepo } from "@/lib/github/client";
import type { NpmPackage } from "@/lib/npm/registry";
import type { Signals } from "./types";

/** Fixed clock for every health test. */
export const NOW = new Date("2026-12-05T00:00:00Z");

export const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();

const baseNpm: NpmPackage = {
  name: "demo",
  description: "Demo",
  keywords: ["demo"],
  latestVersion: "1.2.3",
  license: "MIT",
  repository: "https://github.com/demo/demo",
  homepage: null,
  createdAt: daysAgo(2000),
  latestPublishedAt: daysAgo(30),
  releaseDates: [daysAgo(30)],
  versionCount: 40,
  deprecated: null,
  bundlesTypes: true,
  dependencyCount: 2,
  maintainerCount: 2,
  hasProvenance: false,
  unpackedSize: 10_000,
};

const baseGithub: GitHubRepo = {
  fullName: "demo/demo",
  url: "https://github.com/demo/demo",
  stars: 1000,
  archived: false,
  pushedAt: daysAgo(5),
  openIssues: 10,
  commitsLastYear: 200,
  issuesOpened90d: 10,
  issuesClosed90d: 9,
  recentAuthors: 8,
  topAuthorShare: 0.4,
};

interface Overrides {
  npm?: Partial<NpmPackage>;
  github?: Partial<GitHubRepo> | null;
  downloads?: number[];
  advisories?: Signals["advisories"];
  definitelyTyped?: boolean;
}

/** A healthy package by default. Tests override only the fields they care about. */
export function signals(overrides: Overrides = {}): Signals {
  return {
    npm: { ...baseNpm, ...overrides.npm },
    github: overrides.github === null ? null : { ...baseGithub, ...overrides.github },
    downloads: overrides.downloads ?? Array(52).fill(100_000),
    advisories: overrides.advisories ?? [],
    definitelyTyped: overrides.definitelyTyped ?? false,
  };
}
