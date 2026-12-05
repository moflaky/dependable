import { describe, expect, it } from "vitest";
import { isValidPackageName } from "@/lib/npm/package-name";
import { guidesFor, MIGRATION_GUIDES } from "./guides";

describe("MIGRATION_GUIDES", () => {
  it("is keyed by real package names and links only over https", () => {
    for (const [name, guides] of Object.entries(MIGRATION_GUIDES)) {
      expect(isValidPackageName(name), name).toBe(true);
      for (const guide of guides) expect(new URL(guide.url).protocol).toBe("https:");
    }
  });

  it("finds guides by name, and nothing for unlisted or inherited keys", () => {
    expect(guidesFor("moment")[0].publisher).toBe("you-dont-need");
    expect(guidesFor("zod")).toEqual([]);
    expect(guidesFor("constructor")).toEqual([]);
  });
});
