import type { RepoManifest } from "@/lib/repo/fetch-manifest";

export interface StoredManifest {
  key: string;
  manifest: RepoManifest;
  fetchedAt: string;
}

export interface RepoStore {
  find(key: string): Promise<StoredManifest | null>;
  save(entry: StoredManifest): Promise<void>;
}

export class MemoryRepoStore implements RepoStore {
  private readonly entries = new Map<string, StoredManifest>();

  async find(key: string) {
    return this.entries.get(key) ?? null;
  }

  async save(entry: StoredManifest) {
    this.entries.set(entry.key, entry);
  }
}
