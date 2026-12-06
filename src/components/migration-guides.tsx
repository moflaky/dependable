import type { MigrationGuide } from "@/lib/similar/guides";

/** Links to published migration guides, with who wrote each one. */
export function MigrationGuides({ guides }: { guides: readonly MigrationGuide[] }) {
  return (
    <ul className="flex flex-col divide-y divide-line border-y border-line text-sm">
      {guides.map((guide) => (
        <li
          key={guide.url}
          className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5"
        >
          <a href={guide.url} className="text-accent hover:underline" rel="noreferrer">
            {guide.title} <span aria-hidden>↗</span>
          </a>
          <span className="text-xs text-muted">by {guide.publisher}</span>
        </li>
      ))}
    </ul>
  );
}
