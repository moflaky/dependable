import "server-only";
import { DrizzleGuardStore } from "./drizzle-guard-store";
import { DrizzleQueueStore } from "./drizzle-queue-store";
import { DrizzleRepoStore } from "./drizzle-repo-store";
import { DrizzleStore, type Database } from "./drizzle-store";
import { MemoryGuardStore, type GuardStore } from "./guard-store";
import { MemoryQueueStore, type QueueStore } from "./queue-store";
import { MemoryRepoStore, type RepoStore } from "./repo-store";
import * as schema from "./schema";
import { MemoryStore, type ReportStore } from "./store";

export interface Stores {
  reports: ReportStore;
  guard: GuardStore;
  queue: QueueStore;
  repos: RepoStore;
}

/**
 * Picks the backend for this environment, once per process:
 * - `DATABASE_URL` (or Netlify DB's `NETLIFY_DATABASE_URL`): Neon Postgres over HTTP.
 * - Local development without one: an embedded PGlite database in `.data/`, migrated on start.
 * - Production without one: memory only. The app still works, it just forgets between instances.
 *
 * Held on globalThis rather than in module scope: dev hot reloads and Next's separate
 * render environments re-evaluate this module, and two PGlite instances writing the
 * same folder corrupt it.
 */
const holder = globalThis as typeof globalThis & { __dependableStores?: Promise<Stores> };

export function getStores(): Promise<Stores> {
  holder.__dependableStores ??= createStores().catch((error) => {
    console.error("[dependable] Database unavailable, caching in memory instead.", error);
    return memoryStores();
  });
  return holder.__dependableStores;
}

function memoryStores(): Stores {
  return {
    reports: new MemoryStore(),
    guard: new MemoryGuardStore(),
    queue: new MemoryQueueStore(),
    repos: new MemoryRepoStore(),
  };
}

function drizzleStores(db: Database): Stores {
  return {
    reports: new DrizzleStore(db),
    guard: new DrizzleGuardStore(db),
    queue: new DrizzleQueueStore(db),
    repos: new DrizzleRepoStore(db),
  };
}

async function createStores(): Promise<Stores> {
  const url = process.env.DATABASE_URL ?? process.env.NETLIFY_DATABASE_URL;

  if (url) {
    const { neon } = await import("@neondatabase/serverless");
    const { drizzle } = await import("drizzle-orm/neon-http");
    return drizzleStores(drizzle(neon(url), { schema }));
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
    return drizzleStores(db);
  }

  console.warn("[dependable] No DATABASE_URL set. Reports are cached in memory only.");
  return memoryStores();
}
