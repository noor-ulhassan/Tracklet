CREATE TABLE "app_setting" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "roadmap_item" ADD COLUMN "min_days" integer;--> statement-breakpoint
ALTER TABLE "roadmap_item" ADD COLUMN "max_days" integer;--> statement-breakpoint
ALTER TABLE "roadmap_item" ADD COLUMN "video_hours" real;--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "estimate_min_days" integer;--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "estimate_max_days" integer;--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "video_hours" real;