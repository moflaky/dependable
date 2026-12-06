import type { MigrationGuide } from "@/lib/similar/guides";

/**
 * Links to published migration guides, with who wrote each one. Ruled rows on their own;
 * `inline` for inside another list, where more rules would be noise.
 */
export function MigrationGuides({
  guides,
  inline = false,
}: {
  guides: readonly MigrationGuide[];
  inline?: boolean;
}) {
  return (
    <ul
      className={
        inline
          ? "flex flex-col gap-1 text-sm"
          : "flex flex-col divide-y divide-line border-y border-line text-sm"
      }
    >
      {guides.map((guide) => (
        <li
          key={guide.url}
          className={
            inline
              ? "flex flex-wrap items-baseline gap-x-2"
              : "flex flex-wrap items-baseline justify-between gap-x-4 py-2.5"
          }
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
