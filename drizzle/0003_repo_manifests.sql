CREATE TABLE "repo_manifests" (
	"key" text PRIMARY KEY NOT NULL,
	"manifest" jsonb NOT NULL,
	"fetched_at" timestamp with time zone NOT NULL
);
