import { describe, expect, it } from "vitest";
import {
  collectDependencies,
  diffDependencies,
  hasChanges,
  manifestPaths,
  registryName,
  versionRange,
  workspacePatterns,
} from "./manifest";

describe("registryName", () => {
  it.each([
    ["zod", "^3.0.0", "zod"],
    ["@types/node", "22.x", "@types/node"],
    ["react", "latest", "react"],
    ["my-alias", "npm:real-pkg@^1.0.0", "real-pkg"],
    ["scoped-alias", "npm:@scope/real@2", "@scope/real"],
  ])("%s@%s installs %s", (name, spec, expected) => {
    expect(registryName(name, spec)).toBe(expected);
  });

  it.each([
    ["internal", "workspace:*"],
    ["local", "file:../local"],
    ["linked", "link:../linked"],
    ["fork", "git+https://github.com/me/fork.git"],
    ["fork", "github:me/fork"],
    ["fork", "me/fork#main"],
    ["tarball", "https://example.com/pkg.tgz"],
  ])("skips %s@%s", (name, spec) => {
    expect(registryName(name, spec)).toBeNull();
  });
});

describe("workspacePatterns", () => {
  it("reads both package.json shapes and pnpm-workspace.yaml", () => {
    const yaml =
      "packages:\n  - 'apps/*'\n  - \"tools/**\" # comment\n  - '!**/test/**'\ncatalog:\n  - nope\n";
    expect(workspacePatterns({ workspaces: ["packages/*"] }, yaml)).toEqual([
      "packages/*",
      "apps/*",
      "tools/**",
    ]);
    expect(workspacePatterns({ workspaces: { packages: ["libs/*"] } }, null)).toEqual(["libs/*"]);
    expect(workspacePatterns(null, null)).toEqual([]);
  });
});

describe("manifestPaths", () => {
  const tree = [
    "package.json",
    "packages/a/package.json",
    "packages/b/package.json",
    "packages/b/node_modules/x/package.json",
    "packages/a/fixtures/package.json",
    "tools/deep/nested/package.json",
    "docs/package.json",
    "examples/react/basic/package.json",
  ];

  it("returns the root, then workspaces matched by glob, skipping examples and fixtures", () => {
    expect(manifestPaths(tree, ["./packages/*", "tools/**", "examples/*/*"])).toEqual([
      "package.json",
      "packages/a/package.json",
      "packages/b/package.json",
      "tools/deep/nested/package.json",
    ]);
  });

  it("is just the root without workspaces, and respects the cap", () => {
    expect(manifestPaths(tree, [])).toEqual(["package.json"]);
    expect(manifestPaths(tree, ["packages/*"], 2)).toEqual([
      "package.json",
      "packages/a/package.json",
    ]);
  });
});

describe("collectDependencies", () => {
  it("dedupes, prefers runtime over dev, skips internal packages, runtime first", () => {
    const result = collectDependencies([
      { name: "root", devDependencies: { zod: "^3.1", vitest: "^2", "@me/ui": "workspace:*" } },
      { name: "@me/ui", dependencies: { zod: "^3", react: "^19" } },
      { name: "@me/app", dependencies: { "@me/ui": "^1.0.0", chalk: "npm:chalk@5" } },
    ]);
    expect(result).toEqual({
      dependencies: [
        { name: "chalk", kind: "prod", spec: "5" },
        { name: "react", kind: "prod", spec: "^19" },
        { name: "zod", kind: "prod", spec: "^3, ^3.1" },
        { name: "vitest", kind: "dev", spec: "^2" },
      ],
      omitted: 0,
    });
  });

  it("caps the list, dropping dev dependencies first", () => {
    const result = collectDependencies(
      [{ dependencies: { a: "1" }, devDependencies: { b: "1" } }],
      1,
    );
    expect(result).toEqual({ dependencies: [{ name: "a", kind: "prod", spec: "1" }], omitted: 1 });
  });
});

describe("versionRange", () => {
  it("strips alias prefixes", () => {
    expect(versionRange("^1.2.0")).toBe("^1.2.0");
    expect(versionRange("npm:@scope/real@~2.0.0")).toBe("~2.0.0");
    expect(versionRange("npm:real")).toBe("*");
  });
});

describe("diffDependencies", () => {
  it("finds added, removed, and re-ranged packages", () => {
    const changes = diffDependencies(
      [
        { name: "a", kind: "prod", spec: "^1" },
        { name: "b", kind: "prod", spec: "^1" },
        { name: "legacy", kind: "dev" },
      ],
      [
        { name: "a", kind: "prod", spec: "^2" },
        { name: "c", kind: "dev", spec: "^1" },
        { name: "legacy", kind: "dev", spec: "^1" },
      ],
    );
    expect(changes).toEqual({
      added: [{ name: "c", kind: "dev", spec: "^1" }],
      removed: [{ name: "b", kind: "prod", spec: "^1" }],
      updated: [{ name: "a", from: "^1", to: "^2" }],
    });
    expect(hasChanges(changes)).toBe(true);
    expect(hasChanges(diffDependencies([], []))).toBe(false);
  });
});
