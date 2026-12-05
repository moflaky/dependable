import { describe, expect, it } from "vitest";
import { toAdvisories } from "./client";

describe("toAdvisories", () => {
  it("normalises severity, links GitHub advisories, and sorts worst first", () => {
    const advisories = toAdvisories({
      vulns: [
        { id: "GHSA-aaaa", summary: "Moderate one", database_specific: { severity: "MODERATE" } },
        { id: "OSV-1", aliases: ["CVE-1"], summary: "No severity" },
        { id: "PYSEC-1", aliases: ["GHSA-cccc"], database_specific: { severity: "CRITICAL" } },
      ],
    });

    expect(advisories).toEqual([
      {
        id: "PYSEC-1",
        summary: "PYSEC-1",
        severity: "critical",
        url: "https://github.com/advisories/GHSA-cccc",
      },
      {
        id: "GHSA-aaaa",
        summary: "Moderate one",
        severity: "moderate",
        url: "https://github.com/advisories/GHSA-aaaa",
      },
      {
        id: "OSV-1",
        summary: "No severity",
        severity: "unknown",
        url: "https://osv.dev/vulnerability/OSV-1",
      },
    ]);
  });

  it("handles an empty response", () => {
    expect(toAdvisories({})).toEqual([]);
  });
});
