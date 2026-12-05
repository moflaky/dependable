import type { Category } from "@/lib/health/types";

/** Plain-language descriptions of what each category checks. Shared by the home and about pages. */
export const CATEGORIES: { id: Category; title: string; summary: string; checks: string[] }[] = [
  {
    id: "maintenance",
    title: "Maintenance",
    summary: "Is anyone still looking after it?",
    checks: [
      "Deprecation notices and archived repositories",
      "How recently it was released and committed to",
      "Whether issues get closed as fast as they're opened",
      "Whether one person carries the whole project",
    ],
  },
  {
    id: "security",
    title: "Security",
    summary: "Is the version you'd install known to be unsafe?",
    checks: [
      "Published advisories against the latest version, from OSV",
      "Build provenance that ties the release to its source",
    ],
  },
  {
    id: "adoption",
    title: "Adoption",
    summary: "Are other people betting on it too?",
    checks: ["Weekly downloads", "Whether usage is growing or shrinking over 12 weeks"],
  },
  {
    id: "compatibility",
    title: "Compatibility",
    summary: "Will it fit into your project cleanly?",
    checks: [
      "License, and whether it's permissive or copyleft",
      "TypeScript types, bundled or from DefinitelyTyped",
      "How many dependencies it brings with it",
    ],
  },
];
