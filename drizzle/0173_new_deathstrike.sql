CREATE TABLE "edge_move" (
	"error" text,
	"hostname" text PRIMARY KEY NOT NULL,
	"phase" text NOT NULL,
	"started_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL
);
