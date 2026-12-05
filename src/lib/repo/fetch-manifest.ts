import { mapWithConcurrency } from "@/lib/concurrency";
import type { GitHubRepoRef } from "@/lib/github/repo-url";
import { readRateLimit, type RateLimitReading } from "@/lib/github/rate-limit";
import { fetchJson, fetchJsonOrNull, fetchTextOrNull, type FetchJsonOptions } from "@/lib/http";
import {
  collectDependencies,
  manifestPaths,
  workspacePatterns,
  type PackageJson,
  type RepoDependency,
} from "./manifest";

const API = "https://api.github.com";
const RAW = "https://raw.githubusercontent.com";

export interface RepoManifest {
  fullName: string;
  url: string;
  branch: string;
  /** The commit the manifests were read at. */
  sha: string;
  /** How many package.json files were read (0: the repository has none at its root). */
  manifests: number;
  dependencies: RepoDependency[];
  /** Dependencies past the cap, not included. */
  omitted: number;
}

export interface ManifestOptions {
  token?: string;
  onRateLimit?: (reading: RateLimitReading) => void;
}

function parse(text: string | null): PackageJson | null {
  if (!text) return null;
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" ? (value as PackageJson) : null;
  } catch {
    return null;
  }
}

/**
 * Reads a public repository's dependencies at its default branch's latest commit.
 * Costs two or three GitHub API requests (repository, branch, and the file tree for
 * monorepos). The files themselves come from raw.githubusercontent.com, which doesn't
 * count against the API budget. Returns null when the repository doesn't exist or is private.
 */
export async function fetchRepoManifest(
  ref: GitHubRepoRef,
  { token, onRateLimit }: ManifestOptions = {},
): Promise<RepoManifest | null> {
  const api: FetchJsonOptions = {
    headers: token ? { authorization: `bearer ${token}` } : {},
    onHeaders: (headers: Headers) => {
      const reading = readRateLimit(headers);
      if (reading) onRateLimit?.(reading);
    },
  };
  const slug = `${ref.owner}/${ref.repo}`;

  const repo = await fetchJsonOrNull<{
    full_name: string;
    html_url: string;
    default_branch: string;
  }>(`${API}/repos/${slug}`, api);
  if (!repo) return null;

  const branch = await fetchJson<{ commit: { sha: string } }>(
    `${API}/repos/${repo.full_name}/branches/${encodeURIComponent(repo.default_branch)}`,
    api,
  );
  const sha = branch.commit.sha;
  const raw = (path: string) => fetchTextOrNull(`${RAW}/${repo.full_name}/${sha}/${path}`);

  const [rootText, pnpmWorkspace] = await Promise.all([
    raw("package.json"),
    raw("pnpm-workspace.yaml"),
  ]);
  const root = parse(rootText);
  const base = {
    fullName: repo.full_name,
    url: repo.html_url,
    branch: repo.default_branch,
    sha,
  };
  if (!root) return { ...base, manifests: 0, dependencies: [], omitted: 0 };

  const patterns = workspacePatterns(root, pnpmWorkspace);
  let workspaces: PackageJson[] = [];
  if (patterns.length > 0) {
    const tree = await fetchJson<{ tree: { path: string; type: string }[] }>(
      `${API}/repos/${repo.full_name}/git/trees/${sha}?recursive=1`,
      { ...api, timeoutMs: 15_000 },
    );
    const files = tree.tree.filter((entry) => entry.type === "blob").map((entry) => entry.path);
    const paths = manifestPaths(files, patterns).slice(1);
    const texts = await mapWithConcurrency(paths, 8, raw);
    workspaces = texts.map(parse).filter((m): m is PackageJson => m !== null);
  }

  const manifests = [root, ...workspaces];
  return { ...base, manifests: manifests.length, ...collectDependencies(manifests) };
}
