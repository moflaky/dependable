import { ChipLink } from "@/components/chip-link";
import { Section } from "@/components/section";
import { comparePath } from "@/lib/paths";
import { getSimilar } from "@/lib/report";

const SHOWN = 6;

/** One-click additions: alternatives to the first package that aren't in the comparison yet. */
export async function Suggestions({ names, max }: { names: string[]; max: number }) {
  const [anchor] = names;
  if (!anchor || names.length >= max) return null;

  const { label, names: alternatives } = await getSimilar(anchor);
  const options = alternatives.filter((name) => !names.includes(name)).slice(0, SHOWN);
  if (options.length === 0) return null;

  return (
    <Section title={label ? `Other ${label}` : `Similar to ${anchor}`}>
      <ul className="flex flex-wrap gap-2">
        {options.map((name) => (
          <li key={name}>
            <ChipLink href={comparePath([...names, name])} prefix="+">
              {name}
            </ChipLink>
          </li>
        ))}
      </ul>
    </Section>
  );
}
