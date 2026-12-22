CREATE TABLE "site" (
	"created_at" timestamp NOT NULL,
	"id" text PRIMARY KEY NOT NULL,
	"last_seen_at" timestamp,
	"name" text NOT NULL,
	"secret_hash" text NOT NULL,
	"user_id" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "redirect" ADD COLUMN "site_id" text;--> statement-breakpoint
ALTER TABLE "site" ADD CONSTRAINT "site_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "site_userId_idx" ON "site" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "redirect" ADD CONSTRAINT "redirect_site_id_site_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."site"("id") ON DELETE cascade ON UPDATE no action;