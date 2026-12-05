import { ChipLink } from "@/components/chip-link";
import { comparePath } from "@/lib/paths";
import { getSimilar } from "@/lib/report";

/**
 * The most-used alternative to a flagged package, as a one-click comparison. Only from the
 * curated groups: here it reads as advice to switch, and keyword matches are too loose for
 * that. A wrong suggestion is worse than none. (Package pages still show keyword matches,
 * labelled as merely similar.)
 */
export async function SwapSuggestion({ name }: { name: string }) {
  const { label, names } = await getSimilar(name);
  const alternative = names.find((candidate) => candidate !== name);
  if (!label || !alternative) return null;

  return (
    <ChipLink href={comparePath([name, alternative])} prefix="vs">
      {alternative}
    </ChipLink>
  );
}
