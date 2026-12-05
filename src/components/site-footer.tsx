import { Container } from "./container";

const SOURCES = [
  { name: "npm registry", href: "https://docs.npmjs.com/cli/v10/using-npm/registry" },
  { name: "GitHub", href: "https://docs.github.com/en/graphql" },
  { name: "OSV", href: "https://osv.dev" },
];

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line">
      <Container className="flex flex-col gap-2 py-8 text-sm text-muted sm:flex-row sm:justify-between">
        <p>A second opinion before you npm install. Not affiliated with npm or GitHub.</p>
        <p>
          Data from{" "}
          {SOURCES.map((source, i) => (
            <span key={source.name}>
              {i > 0 && (i === SOURCES.length - 1 ? " and " : ", ")}
              <a
                href={source.href}
                className="underline decoration-line-strong underline-offset-2 hover:text-ink"
              >
                {source.name}
              </a>
            </span>
          ))}
          .
        </p>
      </Container>
    </footer>
  );
}
