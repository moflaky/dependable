import { asc, desc, eq } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";
import type { ReportStore, Snapshot, StoredPackage } from "./store";

/** Any Drizzle Postgres database: Neon over HTTP in production, PGlite locally and in tests. */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

const { packages, snapshots } = schema;

export class DrizzleStore implements ReportStore {
  constructor(private readonly db: Database) {}

  async find(name: string): Promise<StoredPackage | null> {
    const [row] = await this.db.select().from(packages).where(eq(packages.name, name)).limit(1);
    return row ? { ...row, fetchedAt: row.fetchedAt.toISOString() } : null;
  }

  async save(entry: StoredPackage, snapshot: Snapshot): Promise<void> {
    const row = { ...entry, fetchedAt: new Date(entry.fetchedAt) };
    await this.db
      .insert(packages)
      .values(row)
      .onConflictDoUpdate({ target: packages.name, set: row });

    const day = { name: entry.name, ...snapshot };
    await this.db
      .insert(snapshots)
      .values(day)
      .onConflictDoUpdate({ target: [snapshots.name, snapshots.day], set: day });
  }

  async history(name: string, limit: number): Promise<Snapshot[]> {
    const rows = await this.db
      .select({
        day: snapshots.day,
        weeklyDownloads: snapshots.weeklyDownloads,
        stars: snapshots.stars,
        openIssues: snapshots.openIssues,
        verdict: snapshots.verdict,
      })
      .from(snapshots)
      .where(eq(snapshots.name, name))
      .orderBy(desc(snapshots.day))
      .limit(limit);
    return rows.reverse();
  }

  async recent(limit: number) {
    const rows = await this.db
      .select({ name: packages.name, verdict: packages.verdict, fetchedAt: packages.fetchedAt })
      .from(packages)
      .orderBy(desc(packages.fetchedAt), asc(packages.name))
      .limit(limit);
    return rows.map((row) => ({ ...row, fetchedAt: row.fetchedAt.toISOString() }));
  }
}
