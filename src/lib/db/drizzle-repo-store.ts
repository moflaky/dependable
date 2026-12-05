import { eq } from "drizzle-orm";
import type { Database } from "./drizzle-store";
import type { RepoStore, StoredManifest } from "./repo-store";
import { repoManifests } from "./schema";

export class DrizzleRepoStore implements RepoStore {
  constructor(private readonly db: Database) {}

  async find(key: string): Promise<StoredManifest | null> {
    const [row] = await this.db
      .select()
      .from(repoManifests)
      .where(eq(repoManifests.key, key))
      .limit(1);
    return row ? { ...row, fetchedAt: row.fetchedAt.toISOString() } : null;
  }

  async save(entry: StoredManifest): Promise<void> {
    const row = { ...entry, fetchedAt: new Date(entry.fetchedAt) };
    await this.db
      .insert(repoManifests)
      .values(row)
      .onConflictDoUpdate({ target: repoManifests.key, set: row });
  }
}
