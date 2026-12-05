import type { MigrationGuide } from "@/lib/similar/guides";

/** Links to published migration guides, with who wrote each one. */
export function MigrationGuides({ guides }: { guides: readonly MigrationGuide[] }) {
  return (
    <ul className="flex flex-col gap-1.5 text-sm">
      {guides.map((guide) => (
        <li key={guide.url}>
          <a href={guide.url} className="text-accent hover:underline" rel="noreferrer">
            {guide.title} <span aria-hidden>↗</span>
          </a>{" "}
          <span className="text-muted">by {guide.publisher}</span>
        </li>
      ))}
    </ul>
  );
}
