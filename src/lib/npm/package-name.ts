/**
 * npm package names: lowercase, optionally scoped, URL-safe characters only.
 * Validating up front means an arbitrary path segment can never reach an upstream URL.
 */
const NAME_PATTERN = /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/;
const MAX_LENGTH = 214;

export function isValidPackageName(name: string): boolean {
  return name.length > 0 && name.length <= MAX_LENGTH && NAME_PATTERN.test(name);
}

/** Normalises user input (`Zod `, `/@types/node/`) into a candidate package name. */
export function normalizePackageName(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^\/+|\/+$/g, "");
}

/** The registry wants scoped names with the slash encoded: `@scope%2fname`. */
export function encodeForRegistry(name: string): string {
  return name.replace("/", "%2f");
}

/** DefinitelyTyped naming: `express` → `@types/express`, `@scope/name` → `@types/scope__name`. */
export function definitelyTypedName(name: string): string {
  const bare = name.startsWith("@") ? name.slice(1).replace("/", "__") : name;
  return `@types/${bare}`;
}
