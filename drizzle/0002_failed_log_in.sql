CREATE TABLE "failed_log_in" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"attempted_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "failed_log_in_email_attempted_at_idx" ON "failed_log_in" USING btree ("email","attempted_at");