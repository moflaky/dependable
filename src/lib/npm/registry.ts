import { fetchJsonOrNull } from "@/lib/http";
import { definitelyTypedName, encodeForRegistry } from "./package-name";

const REGISTRY = "https://registry.npmjs.org";
/** Enough history to judge cadence without storing thousands of versions. */
const MAX_RELEASES = 200;

/** The slice of a registry packument we read. The real document is much larger. */
export interface Packument {
  name: string;
  description?: string;
  keywords?: string[];
  "dist-tags"?: { latest?: string };
  time?: Record<string, string>;
  versions?: Record<string, VersionManifest>;
  repository?: string | { url?: string };
  homepage?: string;
  license?: string;
  maintainers?: { name: string }[];
}

interface VersionManifest {
  deprecated?: string;
  license?: string | { type?: string };
  types?: string;
  typings?: string;
  exports?: unknown;
  dependencies?: Record<string, string>;
  repository?: string | { url?: string };
  dist?: { unpackedSize?: number; attestations?: unknown };
}

/** Everything the app knows about a package from npm, flattened and serializable. */
export interface NpmPackage {
  name: string;
  description: string | null;
  /** Lowercased author-supplied keywords. Used to find similar packages. */
  keywords: string[];
  latestVersion: string;
  license: string | null;
  repository: string | null;
  homepage: string | null;
  createdAt: string;
  latestPublishedAt: string;
  /** Publish dates of stable releases, newest first. */
  releaseDates: string[];
  versionCount: number;
  deprecated: string | null;
  bundlesTypes: boolean;
  dependencyCount: number;
  maintainerCount: number;
  hasProvenance: boolean;
  unpackedSize: number | null;
}

function normalizeKeywords(keywords: unknown): string[] {
  if (!Array.isArray(keywords)) return [];
  const clean = keywords
    .filter((k): k is string => typeof k === "string")
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(clean)];
}

const isStable = (version: string) => !version.includes("-");

function licenseOf(manifest: VersionManifest, packument: Packument): string | null {
  const license = manifest.license ?? packument.license;
  if (!license) return null;
  return typeof license === "string" ? license : (license.type ?? null);
}

function repositoryOf(field: VersionManifest["repository"]): string | null {
  if (!field) return null;
  return typeof field === "string" ? field : (field.url ?? null);
}

function declaresTypes(manifest: VersionManifest): boolean {
  if (manifest.types || manifest.typings) return true;
  return JSON.stringify(manifest.exports ?? {}).includes('"types"');
}

/** Pure mapping from a raw packument. Returns null for unpublished packages. */
export function toNpmPackage(packument: Packument): NpmPackage | null {
  const latestVersion = packument["dist-tags"]?.latest;
  const latest = latestVersion ? packument.versions?.[latestVersion] : undefined;
  const time = packument.time ?? {};
  if (!latestVersion || !latest || !time[latestVersion]) return null;

  const releaseDates = Object.entries(time)
    .filter(([version]) => version !== "created" && version !== "modified" && isStable(version))
    .map(([, date]) => date)
    .sort((a, b) => b.localeCompare(a))
    .slice(0, MAX_RELEASES);

  return {
    name: packument.name,
    description: packument.description ?? null,
    keywords: normalizeKeywords(packument.keywords),
    latestVersion,
    license: licenseOf(latest, packument),
    repository: repositoryOf(latest.repository ?? packument.repository),
    homepage: packument.homepage ?? null,
    createdAt: time.created ?? time[latestVersion],
    latestPublishedAt: time[latestVersion],
    releaseDates,
    versionCount: Object.keys(packument.versions ?? {}).length,
    deprecated: latest.deprecated ?? null,
    bundlesTypes: declaresTypes(latest),
    dependencyCount: Object.keys(latest.dependencies ?? {}).length,
    maintainerCount: packument.maintainers?.length ?? 0,
    hasProvenance: Boolean(latest.dist?.attestations),
    unpackedSize: latest.dist?.unpackedSize ?? null,
  };
}

export async function fetchNpmPackage(name: string): Promise<NpmPackage | null> {
  const packument = await fetchJsonOrNull<Packument>(`${REGISTRY}/${encodeForRegistry(name)}`, {
    timeoutMs: 15_000,
  });
  return packument ? toNpmPackage(packument) : null;
}

/** Whether a DefinitelyTyped package exists for `name`. */
export async function hasDefinitelyTyped(name: string): Promise<boolean> {
  const typesName = encodeForRegistry(definitelyTypedName(name));
  const latest = await fetchJsonOrNull<{ version: string }>(`${REGISTRY}/${typesName}/latest`);
  return latest !== null;
}
