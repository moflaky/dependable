import { isValidPackageName } from "@/lib/npm/package-name";

/**
 * Reading a repository's dependencies from its package.json files. Pure: the network
 * side lives in `fetch-manifest.ts`.
 */

export const MAX_DEPENDENCIES = 150;
export const MAX_MANIFESTS = 40;

export type DependencyKind = "prod" | "dev";

export interface RepoDependency {
  name: string;
  kind: DependencyKind;
}

export interface PackageJson {
  name?: string;
  workspaces?: string[] | { packages?: string[] };
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
}

const LOCAL = /^(workspace|file|link|portal|patch):/;
const REMOTE = /^(git|git\+\w+|https?|github|gitlab|bitbucket):|^[\w.-]+\/[\w.-]+(#.*)?$/;
const ALIAS = /^npm:((?:@[^/@]+\/)?[^@]+)(?:@.*)?$/;

/**
 * The npm package a dependency actually installs, or null when it isn't from the registry:
 * workspace and file links, git URLs, and `user/repo` shorthands. Aliases (`npm:real@^1`)
 * resolve to the real package.
 */
export function registryName(name: string, spec: string): string | null {
  const trimmed = spec.trim();
  if (LOCAL.test(trimmed) || REMOTE.test(trimmed)) return null;
  const alias = ALIAS.exec(trimmed);
  const real = alias ? alias[1] : name;
  return isValidPackageName(real) ? real : null;
}

/** Workspace globs from package.json `workspaces` and pnpm-workspace.yaml. Negations dropped. */
export function workspacePatterns(root: PackageJson | null, pnpmWorkspace: string | null) {
  const fromPackageJson = Array.isArray(root?.workspaces)
    ? root.workspaces
    : (root?.workspaces?.packages ?? []);
  return [...fromPackageJson, ...pnpmPackages(pnpmWorkspace)].filter((p) => !p.startsWith("!"));
}

/** Just enough YAML for pnpm-workspace.yaml's `packages:` list, without a YAML parser. */
function pnpmPackages(yaml: string | null): string[] {
  if (!yaml) return [];
  const patterns: string[] = [];
  let inPackages = false;
  for (const line of yaml.split(/\r?\n/)) {
    if (/^packages:\s*$/.test(line)) inPackages = true;
    else if (/^\S/.test(line)) inPackages = false;
    else if (inPackages) {
      const item = /^\s+-\s*['"]?([^'"#]+?)['"]?\s*(#.*)?$/.exec(line);
      if (item) patterns.push(item[1]);
    }
  }
  return patterns;
}

function globToRegExp(glob: string): RegExp {
  const body = glob
    .replace(/^\.\//, "")
    .replace(/\/+$/, "")
    .split("/")
    .map((part) =>
      part === "**"
        ? "(?:.+/)?"
        : `${part.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*")}/`,
    )
    .join("");
  return new RegExp(`^${body}package\\.json$`);
}

/** Workspaces that demonstrate or test the project rather than ship or build it. */
const NOT_THE_PROJECT =
  /(^|\/)(examples?|samples?|fixtures?|__fixtures__|tests?|__tests__|e2e|playgrounds?|benchmarks?)\//;

/**
 * The package.json files to read: the root first, then every workspace that matches,
 * except examples, fixtures, and test apps, whose dependencies aren't the project's.
 */
export function manifestPaths(treePaths: string[], patterns: string[], max = MAX_MANIFESTS) {
  const matchers = patterns.map(globToRegExp);
  const workspaces = treePaths
    .filter((path) => path.endsWith("package.json") && !path.includes("node_modules/"))
    .filter((path) => !NOT_THE_PROJECT.test(path))
    .filter((path) => path !== "package.json" && matchers.some((m) => m.test(path)))
    .sort();
  return ["package.json", ...workspaces].slice(0, max);
}

/**
 * Every registry dependency across the manifests, once each. A package that is a
 * runtime dependency anywhere counts as one. Workspace packages depending on each other
 * are internal and skipped. Runtime dependencies come first when capping.
 */
export function collectDependencies(manifests: PackageJson[], max = MAX_DEPENDENCIES) {
  const internal = new Set(manifests.map((m) => m.name).filter(Boolean));
  const kinds = new Map<string, DependencyKind>();

  const add = (deps: Record<string, string> | undefined, kind: DependencyKind) => {
    for (const [name, spec] of Object.entries(deps ?? {})) {
      if (typeof spec !== "string" || internal.has(name)) continue;
      const real = registryName(name, spec);
      if (!real || internal.has(real)) continue;
      if (kind === "prod" || !kinds.has(real)) kinds.set(real, kind);
    }
  };

  for (const manifest of manifests) {
    add(manifest.dependencies, "prod");
    add(manifest.optionalDependencies, "prod");
    add(manifest.peerDependencies, "prod");
  }
  for (const manifest of manifests) add(manifest.devDependencies, "dev");

  const all = [...kinds].map(([name, kind]) => ({ name, kind }));
  const order = (d: RepoDependency) => (d.kind === "prod" ? 0 : 1);
  all.sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name));
  return { dependencies: all.slice(0, max), omitted: Math.max(0, all.length - max) };
}
