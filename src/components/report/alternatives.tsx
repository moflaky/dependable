import Link from "next/link";
import { ButtonLink } from "@/components/button-link";
import { Section } from "@/components/section";
import { comparePath } from "@/lib/paths";
import { getSimilar } from "@/lib/report";

/** How many alternatives a one-click comparison starts with, besides the package itself. */
const PREFILLED = 2;
const SHOWN = 5;

const compareLabel = "Compare with alternatives";

/** The page's main call to action. Prefills the closest alternatives once they're known. */
export async function CompareButton({ name }: { name: string }) {
  const { names } = await getSimilar(name);
  return (
    <ButtonLink href={comparePath([name, ...names.slice(0, PREFILLED)])}>
      {compareLabel} <span aria-hidden>→</span>
    </ButtonLink>
  );
}

/** Rendered while alternatives load: same button, opening the compare page to pick them. */
export function CompareButtonFallback({ name }: { name: string }) {
  return (
    <ButtonLink href={comparePath([name])}>
      {compareLabel} <span aria-hidden>→</span>
    </ButtonLink>
  );
}

export async function Alternatives({ name }: { name: string }) {
  const { label, names } = await getSimilar(name);
  if (names.length === 0) return null;
  const shown = names.slice(0, SHOWN);

  return (
    <Section
      title={label ? `Other ${label}` : "Similar packages"}
      action={
        <Link
          href={comparePath([name, ...shown.slice(0, PREFILLED)])}
          className="text-sm text-accent hover:underline"
        >
          Compare top {Math.min(PREFILLED, shown.length) + 1} →
        </Link>
      }
    >
      <ul className="flex flex-wrap gap-2">
        {shown.map((alternative) => (
          <li key={alternative}>
            <Link
              href={comparePath([name, alternative])}
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 font-mono text-sm hover:border-line-strong hover:bg-sunken"
            >
              <span className="text-muted" aria-hidden>
                vs
              </span>
              {alternative}
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
