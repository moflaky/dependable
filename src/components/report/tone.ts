import type { Tone, Verdict } from "@/lib/health/types";

/** Every tone-dependent style in the app comes from these two maps. */

export const TONE_STYLES: Record<
  Tone,
  { dot: string; text: string; soft: string; border: string }
> = {
  good: { dot: "bg-good", text: "text-good", soft: "bg-good-soft", border: "border-good" },
  neutral: {
    dot: "bg-line-strong",
    text: "text-muted",
    soft: "bg-sunken",
    border: "border-line-strong",
  },
  warn: { dot: "bg-warn", text: "text-warn", soft: "bg-warn-soft", border: "border-warn" },
  bad: { dot: "bg-bad", text: "text-bad", soft: "bg-bad-soft", border: "border-bad" },
};

export const VERDICTS: Record<Verdict, { label: string; summary: string; tone: Tone }> = {
  healthy: {
    label: "Looks dependable",
    summary: "No red flags. Maintained, safe as far as anyone knows, and in real use.",
    tone: "good",
  },
  caution: {
    label: "Use with care",
    summary: "Nothing disqualifying, but a few things are worth knowing before you commit.",
    tone: "warn",
  },
  avoid: {
    label: "Think twice",
    summary: "At least one serious problem. Look for an alternative unless you have a reason.",
    tone: "bad",
  },
};
