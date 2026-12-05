import { describe, expect, it } from "vitest";
import {
  definitelyTypedName,
  encodeForRegistry,
  isValidPackageName,
  normalizePackageName,
} from "./package-name";

describe("isValidPackageName", () => {
  it.each(["zod", "react-dom", "@tanstack/react-query", "lodash.merge", "@types/node"])(
    "accepts %s",
    (name) => expect(isValidPackageName(name)).toBe(true),
  );

  it.each(["", "Zod", "../etc/passwd", "@scope", "@scope/", "a b", "foo/bar", "@a/b/c"])(
    "rejects %j",
    (name) => expect(isValidPackageName(name)).toBe(false),
  );
});

describe("normalizePackageName", () => {
  it("trims, lowercases, and strips surrounding slashes", () => {
    expect(normalizePackageName("  /@TanStack/React-Query/ ")).toBe("@tanstack/react-query");
  });
});

describe("encodeForRegistry", () => {
  it("encodes the scope separator", () => {
    expect(encodeForRegistry("@tanstack/react-query")).toBe("@tanstack%2freact-query");
    expect(encodeForRegistry("zod")).toBe("zod");
  });
});

describe("definitelyTypedName", () => {
  it("maps plain and scoped names", () => {
    expect(definitelyTypedName("express")).toBe("@types/express");
    expect(definitelyTypedName("@babel/core")).toBe("@types/babel__core");
  });
});
