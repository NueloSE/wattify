CREATE TABLE "appliances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"name" text NOT NULL,
	"watts" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "appliances_household_id_name_unique" UNIQUE("household_id","name")
);
--> statement-breakpoint
ALTER TABLE "power_sessions" ADD COLUMN "load" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "power_sessions" ADD COLUMN "appliances" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "appliances" ADD CONSTRAINT "appliances_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Existing households get the default appliances; sessions keep the one appliance they had.
INSERT INTO "appliances" ("household_id", "name", "watts")
SELECT "h"."id", "d"."name", "d"."watts"
FROM "households" "h"
CROSS JOIN (VALUES ('Light bulb', 10), ('Fan', 50), ('TV', 80), ('Fridge', 150), ('E-bike charger', 250)) AS "d"("name", "watts");--> statement-breakpoint
UPDATE "power_sessions" SET "appliances" = ARRAY[CASE "appliance"
  WHEN 'bulb' THEN 'Light bulb' WHEN 'fan' THEN 'Fan' WHEN 'tv' THEN 'TV' WHEN 'fridge' THEN 'Fridge'
  ELSE 'E-bike charger' END];--> statement-breakpoint
UPDATE "power_sessions" "s"
SET "load" = jsonb_build_array(jsonb_build_object('id', "a"."id", 'name', "a"."name", 'watts', "a"."watts"))
FROM "appliances" "a"
WHERE "a"."household_id" = "s"."household_id" AND "a"."name" = "s"."appliances"[1];
