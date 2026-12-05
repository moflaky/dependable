CREATE TABLE "refresh_queue" (
	"name" text PRIMARY KEY NOT NULL,
	"priority" integer NOT NULL,
	"enqueued_at" timestamp with time zone NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX "refresh_queue_order_idx" ON "refresh_queue" USING btree ("priority","enqueued_at");