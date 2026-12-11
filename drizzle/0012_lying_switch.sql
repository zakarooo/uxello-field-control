ALTER TYPE "public"."procedure_status" ADD VALUE 'in_technical_review' BEFORE 'validated';--> statement-breakpoint
ALTER TYPE "public"."procedure_status" ADD VALUE 'in_qse_review' BEFORE 'validated';--> statement-breakpoint
ALTER TYPE "public"."procedure_status" ADD VALUE 'to_correct' BEFORE 'validated';--> statement-breakpoint
ALTER TYPE "public"."procedure_status" ADD VALUE 'suspended' BEFORE 'archived';--> statement-breakpoint
ALTER TABLE "procedure_versions" ADD COLUMN "review_cycle" integer DEFAULT 1 NOT NULL;