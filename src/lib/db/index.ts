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
let storePromise: Promise<ReportStore> | undefined;

export function getStore(): Promise<ReportStore> {
  storePromise ??= createStore();
  return storePromise;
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
    const db = drizzle(new PGlite(".data/pglite"), { schema });
    await migrate(db, { migrationsFolder: "./drizzle" });
    return new DrizzleStore(db);
  }

  console.warn("[dependable] No DATABASE_URL set. Reports are cached in memory only.");
  return new MemoryStore();
}
