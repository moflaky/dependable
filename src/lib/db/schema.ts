import {
  bigint,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import type { GitHubResource } from "@/lib/github/rate-limit";
import type { Signals, Verdict } from "@/lib/health/types";
import type { RepoManifest } from "@/lib/repo/fetch-manifest";

/**
 * One row per package: the raw signals from the last successful fetch.
 * Health is not stored. It is recomputed from signals on read, so improving a rule
 * changes every report at once without refetching anything.
 */
export const packages = pgTable(
  "packages",
  {
    name: text("name").primaryKey(),
    signals: jsonb("signals").$type<Signals>().notNull(),
    /** Denormalised from the evaluated signals so listings can filter without parsing JSON. */
    verdict: text("verdict").$type<Verdict>().notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("packages_fetched_at_idx").on(table.fetchedAt)],
);

/**
 * At most one row per package per day. Builds the history that no upstream API offers:
 * how stars, open issues, and the verdict itself moved over time.
 */
export const snapshots = pgTable(
  "snapshots",
  {
    name: text("name")
      .notNull()
      .references(() => packages.name, { onDelete: "cascade" }),
    day: date("day", { mode: "string" }).notNull(),
    weeklyDownloads: bigint("weekly_downloads", { mode: "number" }).notNull(),
    stars: integer("stars"),
    openIssues: integer("open_issues"),
    verdict: text("verdict").$type<Verdict>().notNull(),
  },
  (table) => [primaryKey({ columns: [table.name, table.day] })],
);

export type PackageRow = typeof packages.$inferSelect;
export type SnapshotRow = typeof snapshots.$inferSelect;

/**
 * Fixed-window counters for work that costs us upstream requests, keyed by something like
 * `fetch:<hashed ip>`. Old windows are pruned by the queue job.
 */
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    hits: integer("hits").notNull(),
  },
  (table) => [primaryKey({ columns: [table.key, table.windowStart] })],
);

/** The last rate-limit headers GitHub sent, per API, shared by every server instance. */
export const apiBudgets = pgTable("api_budgets", {
  resource: text("resource").$type<GitHubResource>().primaryKey(),
  remaining: integer("remaining").notNull(),
  resetAt: timestamp("reset_at", { withTimezone: true }).notNull(),
});

/**
 * Packages waiting for a background refresh, one row per name however often it's asked for.
 * Lower priority numbers go first: a visitor waiting on a page, then repository reports,
 * then pre-warming.
 */
export const refreshQueue = pgTable(
  "refresh_queue",
  {
    name: text("name").primaryKey(),
    priority: integer("priority").notNull(),
    enqueuedAt: timestamp("enqueued_at", { withTimezone: true }).notNull(),
    attempts: integer("attempts").notNull().default(0),
  },
  (table) => [index("refresh_queue_order_idx").on(table.priority, table.enqueuedAt)],
);

/** The dependency list read from a repository, so repeat visits don't re-read GitHub. */
export const repoManifests = pgTable("repo_manifests", {
  /** `owner/repo`, lowercased: GitHub names are case-insensitive. */
  key: text("key").primaryKey(),
  manifest: jsonb("manifest").$type<RepoManifest>().notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull(),
});
