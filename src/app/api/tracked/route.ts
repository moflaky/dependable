import { mapWithConcurrency } from "@/lib/concurrency";
import { resolveRepoReport } from "@/lib/repo";
import { resolveReport } from "@/lib/report";
import { packageStatus, repoStatus, type TrackedStatus } from "@/lib/tracking/status";
import { isValidId, MAX_TRACKED, type TrackedKind } from "@/lib/tracking/tracked";

/**
 * Statuses for a visitor's tracked list. POST so the list travels in the body, out of URLs
 * and access logs. Nothing is stored: the list exists only in the visitor's browser.
 * Each item goes through the same admission and queue as a page view would.
 */
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const raw = (body as { items?: unknown } | null)?.items;
  if (!Array.isArray(raw))
    return Response.json({ error: "Expected { items: [...] }" }, { status: 400 });

  const items = raw
    .filter(
      (item): item is { kind: TrackedKind; id: string } =>
        (item?.kind === "package" || item?.kind === "repo") &&
        typeof item.id === "string" &&
        isValidId(item.kind, item.id),
    )
    .slice(0, MAX_TRACKED);

  const statuses = await mapWithConcurrency(
    items,
    5,
    async ({ kind, id }): Promise<TrackedStatus> => {
      try {
        if (kind === "package") return packageStatus(id, await resolveReport(id));
        const [owner, repo] = id.split("/");
        return repoStatus(id, await resolveRepoReport({ owner, repo }));
      } catch (error) {
        console.error(`[dependable] tracked status failed for ${id}`, error);
        return { kind, id, status: "unavailable" };
      }
    },
  );

  return Response.json({ items: statuses }, { headers: { "cache-control": "no-store" } });
}
