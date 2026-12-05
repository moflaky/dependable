import { RULES } from "./rules";
import type { Finding, Health, Rule, Signals, Tone, Verdict } from "./types";

const TONE_ORDER: Tone[] = ["bad", "warn", "good", "neutral"];
/** Two or more warnings add up to a reason for caution. One alone does not. */
const CAUTION_AT_WARNINGS = 2;

export function verdictFor(findings: Finding[]): Verdict {
  if (findings.some((f) => f.tone === "bad")) return "avoid";
  const warnings = findings.filter((f) => f.tone === "warn").length;
  return warnings >= CAUTION_AT_WARNINGS ? "caution" : "healthy";
}

/** Runs every rule and orders findings problems-first. Pure: same input, same output. */
export function evaluate(signals: Signals, now: Date, rules: readonly Rule[] = RULES): Health {
  const findings = rules
    .map((rule) => rule({ signals, now }))
    .filter((finding): finding is Finding => finding !== null)
    .sort((a, b) => TONE_ORDER.indexOf(a.tone) - TONE_ORDER.indexOf(b.tone));

  return { verdict: verdictFor(findings), findings };
}
