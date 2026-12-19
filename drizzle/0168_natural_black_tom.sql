ALTER TABLE "service" ADD COLUMN "preview_forks" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "service" ADD COLUMN "preview_from_fork" boolean DEFAULT false NOT NULL;