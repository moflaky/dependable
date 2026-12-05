import "server-only";
import { DrizzleStore } from "./drizzle-store";
import * as schema from "./schema";
import { MemoryStore, type ReportStore } from "./store";

/**
 * Picks the store for this environment, once per process:
 * - `DATABASE_URL` (or Netlify DB's `NETLIFY_DATABASE_URL`): Neon Postgres over HTTP.
 * - Local development without one: an embedded PGlite database in `.data/`, migrated on start.
 * - Production without one: memory only. The app still works, it just forgets between instances.
 */
/**
 * Held on globalThis rather than in module scope: dev hot reloads and Next's separate
 * render environments re-evaluate this module, and two PGlite instances writing the
 * same folder corrupt it.
 */
const holder = globalThis as typeof globalThis & { __dependableStore?: Promise<ReportStore> };

export function getStore(): Promise<ReportStore> {
  holder.__dependableStore ??= createStore().catch((error) => {
    console.error("[dependable] Database unavailable, caching in memory instead.", error);
    return new MemoryStore();
  });
  return holder.__dependableStore;
}

async function createStore(): Promise<ReportStore> {
  const url = process.env.DATABASE_URL ?? process.env.NETLIFY_DATABASE_URL;

  if (url) {
    const { neon } = await import("@neondatabase/serverless");
    const { drizzle } = await import("drizzle-orm/neon-http");
    return new DrizzleStore(drizzle(neon(url), { schema }));
  }

  if (process.env.NODE_ENV === "development") {
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    const { mkdir } = await import("node:fs/promises");
    const { join } = await import("node:path");
    const dataDir = join(process.cwd(), ".data", "pglite");
    await mkdir(dataDir, { recursive: true });
    const db = drizzle(new PGlite(dataDir), { schema });
    await migrate(db, { migrationsFolder: "./drizzle" });
    return new DrizzleStore(db);
  }

  console.warn("[dependable] No DATABASE_URL set. Reports are cached in memory only.");
  return new MemoryStore();
}
