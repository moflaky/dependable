import type { GitHubRepo } from "@/lib/github/client";
import type { WeeklyDownloads } from "@/lib/npm/downloads";
import type { NpmPackage } from "@/lib/npm/registry";
import type { Advisory } from "@/lib/osv/client";

/** Every raw fact the rules may look at. Collected once, evaluated purely. */
export interface Signals {
  npm: NpmPackage;
  downloads: WeeklyDownloads;
  github: GitHubRepo | null;
  advisories: Advisory[];
  definitelyTyped: boolean;
}

export type Tone = "good" | "neutral" | "warn" | "bad";

export type Category = "maintenance" | "security" | "adoption" | "compatibility";

export interface Finding {
  /** Stable identifier of the rule that produced it. */
  id: string;
  category: Category;
  tone: Tone;
  title: string;
  detail: string;
}

export type Verdict = "healthy" | "caution" | "avoid";

export interface Health {
  verdict: Verdict;
  findings: Finding[];
}

export interface RuleContext {
  signals: Signals;
  now: Date;
}

/** A rule inspects the signals and reports at most one finding. */
export type Rule = (context: RuleContext) => Finding | null;
