CREATE TABLE "product" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"business_id" uuid NOT NULL,
	"sku" text NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"cost_price" integer NOT NULL,
	"sale_price" integer NOT NULL,
	"reorder_point" integer NOT NULL,
	"on_hand_quantity" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_business_id_business_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."business"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "product_business_sku_idx" ON "product" USING btree ("business_id",lower("sku"));--> statement-breakpoint
CREATE INDEX "product_business_category_idx" ON "product" USING btree ("business_id","category");