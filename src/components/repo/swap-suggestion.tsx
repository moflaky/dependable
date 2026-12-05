import { ChipLink } from "@/components/chip-link";
import { comparePath } from "@/lib/paths";
import { getSimilar } from "@/lib/report";

/** The most-used alternative to a flagged package, as a one-click comparison. */
export async function SwapSuggestion({ name }: { name: string }) {
  const { names } = await getSimilar(name);
  const alternative = names.find((candidate) => candidate !== name);
  if (!alternative) return null;

  return (
    <ChipLink href={comparePath([name, alternative])} prefix="vs">
      {alternative}
    </ChipLink>
  );
}
