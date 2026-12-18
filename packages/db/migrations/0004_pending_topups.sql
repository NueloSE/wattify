ALTER TYPE "public"."payment_status" ADD VALUE 'pending' BEFORE 'succeeded';--> statement-breakpoint
ALTER TABLE "topups" ALTER COLUMN "payment_hash" DROP NOT NULL;