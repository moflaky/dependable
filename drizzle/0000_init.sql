CREATE TABLE "packages" (
	"name" text PRIMARY KEY NOT NULL,
	"signals" jsonb NOT NULL,
	"verdict" text NOT NULL,
	"fetched_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "snapshots" (
	"name" text NOT NULL,
	"day" date NOT NULL,
	"weekly_downloads" bigint NOT NULL,
	"stars" integer,
	"open_issues" integer,
	"verdict" text NOT NULL,
	CONSTRAINT "snapshots_name_day_pk" PRIMARY KEY("name","day")
);
--> statement-breakpoint
ALTER TABLE "snapshots" ADD CONSTRAINT "snapshots_name_packages_name_fk" FOREIGN KEY ("name") REFERENCES "public"."packages"("name") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "packages_fetched_at_idx" ON "packages" USING btree ("fetched_at");