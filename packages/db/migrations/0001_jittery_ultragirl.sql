CREATE TYPE "public"."payment_status" AS ENUM('succeeded', 'failed');--> statement-breakpoint
CREATE TYPE "public"."session_status" AS ENUM('active', 'ended');--> statement-breakpoint
CREATE TYPE "public"."tick_status" AS ENUM('pending', 'paid', 'expired');--> statement-breakpoint
CREATE TABLE "power_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"meter_id" uuid NOT NULL,
	"appliance" text NOT NULL,
	"status" "session_status" DEFAULT 'active' NOT NULL,
	"start_total_mwh" bigint NOT NULL,
	"energy_mwh" bigint,
	"end_reason" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ticks" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"session_id" uuid NOT NULL,
	"payment_hash" text NOT NULL,
	"invoice" text NOT NULL,
	"amount_shannon" bigint NOT NULL,
	"energy_mwh" bigint NOT NULL,
	"status" "tick_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"paid_at" timestamp with time zone,
	CONSTRAINT "ticks_payment_hash_unique" UNIQUE("payment_hash")
);
--> statement-breakpoint
CREATE TABLE "topups" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"agent_id" uuid NOT NULL,
	"household_id" uuid NOT NULL,
	"naira" integer NOT NULL,
	"amount_shannon" bigint NOT NULL,
	"payment_hash" text NOT NULL,
	"status" "payment_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "topups_payment_hash_unique" UNIQUE("payment_hash")
);
--> statement-breakpoint
ALTER TABLE "households" ADD COLUMN "deposit_tx" text;--> statement-breakpoint
ALTER TABLE "households" ADD COLUMN "deposit_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "power_sessions" ADD CONSTRAINT "power_sessions_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "power_sessions" ADD CONSTRAINT "power_sessions_meter_id_meters_id_fk" FOREIGN KEY ("meter_id") REFERENCES "public"."meters"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticks" ADD CONSTRAINT "ticks_session_id_power_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."power_sessions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "topups" ADD CONSTRAINT "topups_agent_id_users_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "topups" ADD CONSTRAINT "topups_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "one_active_session" ON "power_sessions" USING btree ("household_id") WHERE "power_sessions"."status" = 'active';