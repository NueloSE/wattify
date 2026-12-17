CREATE TYPE "public"."meter_adapter" AS ENUM('simulated', 'shelly');--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('household', 'agent', 'operator');--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"actor" uuid,
	"action" text NOT NULL,
	"entity" text,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "households" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"cap_per_payment" bigint DEFAULT 10000000 NOT NULL,
	"cap_per_session" bigint DEFAULT 500000000 NOT NULL,
	CONSTRAINT "households_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "meters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"household_id" uuid,
	"adapter" "meter_adapter" DEFAULT 'simulated' NOT NULL,
	"credit_mwh" bigint DEFAULT 0 NOT NULL,
	"total_mwh" bigint DEFAULT 0 NOT NULL,
	CONSTRAINT "meters_name_unique" UNIQUE("name"),
	CONSTRAINT "meters_household_id_unique" UNIQUE("household_id")
);
--> statement-breakpoint
CREATE TABLE "tariffs" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"naira_per_kwh" integer NOT NULL,
	"naira_per_ckb" integer NOT NULL,
	"effective_from" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY NOT NULL,
	"role" "role" NOT NULL,
	"display_name" text NOT NULL,
	"credential_id" text NOT NULL,
	"credential_public_key" "bytea" NOT NULL,
	"sign_count" integer DEFAULT 0 NOT NULL,
	"transports" text[] DEFAULT '{}' NOT NULL,
	"fiber_pubkey" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_credential_id_unique" UNIQUE("credential_id"),
	CONSTRAINT "users_fiber_pubkey_unique" UNIQUE("fiber_pubkey")
);
--> statement-breakpoint
ALTER TABLE "households" ADD CONSTRAINT "households_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meters" ADD CONSTRAINT "meters_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE no action ON UPDATE no action;