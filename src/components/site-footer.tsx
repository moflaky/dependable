import { Container } from "./container";

const SOURCES = [
  { name: "npm registry", href: "https://docs.npmjs.com/cli/v10/using-npm/registry" },
  { name: "GitHub", href: "https://docs.github.com/en/graphql" },
  { name: "OSV", href: "https://osv.dev" },
];

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line">
      <Container className="grid gap-4 py-8 text-sm text-muted sm:grid-cols-[1fr_auto] sm:items-end">
        <div className="flex flex-col gap-1">
          <p className="font-serif text-base text-ink">
            A second opinion before you <span className="font-mono text-sm">npm install</span>.
          </p>
          <p>Not affiliated with npm or GitHub.</p>
        </div>
        <p className="sm:text-right">
          Sources:{" "}
          {SOURCES.map((source, i) => (
            <span key={source.name}>
              {i > 0 && (i === SOURCES.length - 1 ? " and " : ", ")}
              <a
                href={source.href}
                className="underline decoration-line-strong underline-offset-2 hover:text-ink hover:decoration-ink"
              >
                {source.name}
              </a>
            </span>
          ))}
        </p>
      </Container>
    </footer>
  );
}
