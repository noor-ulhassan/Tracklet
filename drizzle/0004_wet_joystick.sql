DROP INDEX "activity_assignment_idx";--> statement-breakpoint
CREATE INDEX "activity_created_idx" ON "activity" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "assignment_status_idx" ON "assignment" USING btree ("status");--> statement-breakpoint
CREATE INDEX "task_roadmap_item_idx" ON "task" USING btree ("clan_id","roadmap_item");--> statement-breakpoint
CREATE INDEX "activity_assignment_idx" ON "activity" USING btree ("assignment_id","created_at");