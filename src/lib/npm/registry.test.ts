import { describe, expect, it } from "vitest";
import { type Packument, toNpmPackage } from "./registry";

const packument: Packument = {
  name: "demo",
  description: "A demo package",
  keywords: ["Schema", " validation ", "schema"],
  "dist-tags": { latest: "2.0.0" },
  time: {
    created: "2020-01-01T00:00:00.000Z",
    modified: "2026-06-01T00:00:00.000Z",
    "1.0.0": "2020-01-01T00:00:00.000Z",
    "2.0.0-beta.1": "2026-04-01T00:00:00.000Z",
    "2.0.0": "2026-05-01T00:00:00.000Z",
  },
  versions: {
    "1.0.0": {},
    "2.0.0-beta.1": {},
    "2.0.0": {
      license: "MIT",
      exports: { ".": { types: "./index.d.ts", import: "./index.js" } },
      dependencies: { a: "^1", b: "^2" },
      repository: { url: "git+https://github.com/demo/demo.git" },
      dist: { unpackedSize: 1234, attestations: { url: "x" } },
    },
  },
  maintainers: [{ name: "one" }, { name: "two" }],
};

describe("toNpmPackage", () => {
  it("flattens the latest version", () => {
    expect(toNpmPackage(packument)).toEqual({
      name: "demo",
      description: "A demo package",
      keywords: ["schema", "validation"],
      latestVersion: "2.0.0",
      license: "MIT",
      repository: "git+https://github.com/demo/demo.git",
      homepage: null,
      createdAt: "2020-01-01T00:00:00.000Z",
      latestPublishedAt: "2026-05-01T00:00:00.000Z",
      releaseDates: ["2026-05-01T00:00:00.000Z", "2020-01-01T00:00:00.000Z"],
      versionCount: 3,
      deprecated: null,
      bundlesTypes: true,
      dependencyCount: 2,
      maintainerCount: 2,
      hasProvenance: true,
      unpackedSize: 1234,
    });
  });

  it("reads deprecation and legacy license objects", () => {
    const result = toNpmPackage({
      ...packument,
      versions: { "2.0.0": { deprecated: "use other", license: { type: "ISC" } } },
    });
    expect(result?.deprecated).toBe("use other");
    expect(result?.license).toBe("ISC");
    expect(result?.bundlesTypes).toBe(false);
  });

  it("returns null when there is no published latest version", () => {
    expect(toNpmPackage({ name: "gone", time: { unpublished: "x" } })).toBeNull();
  });
});
