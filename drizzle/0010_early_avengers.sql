CREATE TYPE "public"."procedure_phase" AS ENUM('preparation', 'safety', 'execution', 'control', 'return_to_service');--> statement-breakpoint
CREATE TYPE "public"."procedure_resource_type" AS ENUM('tool', 'ppe', 'skill', 'habilitation', 'document');--> statement-breakpoint
CREATE TYPE "public"."procedure_review_decision" AS ENUM('approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."procedure_review_level" AS ENUM('technical', 'qse');--> statement-breakpoint
CREATE TYPE "public"."procedure_step_kind" AS ENUM('action', 'control', 'hold_point', 'verification', 'restoration');--> statement-breakpoint
CREATE TYPE "public"."risk_probability" AS ENUM('low', 'medium', 'high');--> statement-breakpoint
CREATE TYPE "public"."safety_measure_type" AS ENUM('consignation', 'neutralisation', 'balisage', 'compensation', 'verification', 'coordination');--> statement-breakpoint
CREATE TABLE "procedure_phases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"procedure_version_id" uuid NOT NULL,
	"phase" "procedure_phase" NOT NULL,
	"position" integer NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"objective" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "procedure_resources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"procedure_version_id" uuid NOT NULL,
	"resource_type" "procedure_resource_type" NOT NULL,
	"label" text NOT NULL,
	"reference" text,
	"mandatory" boolean DEFAULT true NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "procedure_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"procedure_version_id" uuid NOT NULL,
	"level" "procedure_review_level" NOT NULL,
	"review_cycle" integer DEFAULT 1 NOT NULL,
	"reviewer_id" text,
	"decision" "procedure_review_decision" NOT NULL,
	"comment" text,
	"decided_at" timestamp with time zone DEFAULT now() NOT NULL,
	"signature_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "procedure_risks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"procedure_version_id" uuid NOT NULL,
	"phase_id" uuid,
	"equipment_id" uuid,
	"position" integer NOT NULL,
	"hazard" text NOT NULL,
	"cause" text,
	"consequence" text,
	"severity" "priority" DEFAULT 'medium' NOT NULL,
	"probability" "risk_probability" DEFAULT 'medium' NOT NULL,
	"prevention" text,
	"compensating_measure" text,
	"residual_risk" text,
	"source_document" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "procedure_safety_measures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"procedure_version_id" uuid NOT NULL,
	"phase_id" uuid,
	"linked_risk_id" uuid,
	"position" integer NOT NULL,
	"measure_type" "safety_measure_type" NOT NULL,
	"description" text NOT NULL,
	"requires_authorization" boolean DEFAULT true NOT NULL,
	"verification" text,
	"restoration" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "technical_domains" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"code" text NOT NULL,
	"label" text NOT NULL,
	"description" text,
	"position" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "checklist_items" ADD COLUMN "phase_key" "procedure_phase";--> statement-breakpoint
ALTER TABLE "checklist_items" ADD COLUMN "phase_position" integer;--> statement-breakpoint
ALTER TABLE "checklist_items" ADD COLUMN "step_kind" "procedure_step_kind" DEFAULT 'control' NOT NULL;--> statement-breakpoint
ALTER TABLE "checklist_items" ADD COLUMN "is_hold_point" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "checklist_items" ADD COLUMN "measurement_threshold_id" uuid;--> statement-breakpoint
ALTER TABLE "equipment_categories" ADD COLUMN "technical_domain_id" uuid;--> statement-breakpoint
ALTER TABLE "procedure_steps" ADD COLUMN "phase_id" uuid;--> statement-breakpoint
ALTER TABLE "procedure_steps" ADD COLUMN "step_kind" "procedure_step_kind" DEFAULT 'control' NOT NULL;--> statement-breakpoint
ALTER TABLE "procedure_steps" ADD COLUMN "is_hold_point" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "procedure_steps" ADD COLUMN "measurement_threshold_id" uuid;--> statement-breakpoint
ALTER TABLE "procedure_versions" ADD COLUMN "objective" text;--> statement-breakpoint
ALTER TABLE "procedure_versions" ADD COLUMN "scope" text;--> statement-breakpoint
ALTER TABLE "procedure_versions" ADD COLUMN "installation_type" text;--> statement-breakpoint
ALTER TABLE "procedure_versions" ADD COLUMN "prerequisites" text;--> statement-breakpoint
ALTER TABLE "procedure_versions" ADD COLUMN "safety_conditions" text;--> statement-breakpoint
ALTER TABLE "procedure_versions" ADD COLUMN "return_to_service_conditions" text;--> statement-breakpoint
ALTER TABLE "procedure_versions" ADD COLUMN "anomaly_management" text;--> statement-breakpoint
ALTER TABLE "procedure_versions" ADD COLUMN "change_reason" text;--> statement-breakpoint
ALTER TABLE "procedure_versions" ADD COLUMN "validated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "procedure_versions" ADD COLUMN "suspended_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "procedure_versions" ADD COLUMN "suspension_reason" text;--> statement-breakpoint
ALTER TABLE "procedures" ADD COLUMN "technical_domain_id" uuid;--> statement-breakpoint
ALTER TABLE "stop_points" ADD COLUMN "checklist_item_id" uuid;--> statement-breakpoint
ALTER TABLE "procedure_phases" ADD CONSTRAINT "procedure_phases_procedure_version_id_procedure_versions_id_fk" FOREIGN KEY ("procedure_version_id") REFERENCES "public"."procedure_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "procedure_resources" ADD CONSTRAINT "procedure_resources_procedure_version_id_procedure_versions_id_fk" FOREIGN KEY ("procedure_version_id") REFERENCES "public"."procedure_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "procedure_reviews" ADD CONSTRAINT "procedure_reviews_procedure_version_id_procedure_versions_id_fk" FOREIGN KEY ("procedure_version_id") REFERENCES "public"."procedure_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "procedure_reviews" ADD CONSTRAINT "procedure_reviews_reviewer_id_users_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "procedure_reviews" ADD CONSTRAINT "procedure_reviews_signature_id_signatures_id_fk" FOREIGN KEY ("signature_id") REFERENCES "public"."signatures"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "procedure_risks" ADD CONSTRAINT "procedure_risks_procedure_version_id_procedure_versions_id_fk" FOREIGN KEY ("procedure_version_id") REFERENCES "public"."procedure_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "procedure_risks" ADD CONSTRAINT "procedure_risks_phase_id_procedure_phases_id_fk" FOREIGN KEY ("phase_id") REFERENCES "public"."procedure_phases"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "procedure_risks" ADD CONSTRAINT "procedure_risks_equipment_id_equipment_id_fk" FOREIGN KEY ("equipment_id") REFERENCES "public"."equipment"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "procedure_safety_measures" ADD CONSTRAINT "procedure_safety_measures_procedure_version_id_procedure_versions_id_fk" FOREIGN KEY ("procedure_version_id") REFERENCES "public"."procedure_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "procedure_safety_measures" ADD CONSTRAINT "procedure_safety_measures_phase_id_procedure_phases_id_fk" FOREIGN KEY ("phase_id") REFERENCES "public"."procedure_phases"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "procedure_safety_measures" ADD CONSTRAINT "procedure_safety_measures_linked_risk_id_procedure_risks_id_fk" FOREIGN KEY ("linked_risk_id") REFERENCES "public"."procedure_risks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "technical_domains" ADD CONSTRAINT "technical_domains_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "procedure_phases_version_position_unique" ON "procedure_phases" USING btree ("procedure_version_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "procedure_phases_version_phase_unique" ON "procedure_phases" USING btree ("procedure_version_id","phase");--> statement-breakpoint
CREATE INDEX "procedure_phases_version_idx" ON "procedure_phases" USING btree ("procedure_version_id");--> statement-breakpoint
CREATE INDEX "procedure_resources_version_idx" ON "procedure_resources" USING btree ("procedure_version_id");--> statement-breakpoint
CREATE INDEX "procedure_resources_type_idx" ON "procedure_resources" USING btree ("resource_type");--> statement-breakpoint
CREATE UNIQUE INDEX "procedure_reviews_version_level_cycle_unique" ON "procedure_reviews" USING btree ("procedure_version_id","level","review_cycle");--> statement-breakpoint
CREATE INDEX "procedure_reviews_version_idx" ON "procedure_reviews" USING btree ("procedure_version_id");--> statement-breakpoint
CREATE INDEX "procedure_reviews_signature_idx" ON "procedure_reviews" USING btree ("signature_id");--> statement-breakpoint
CREATE UNIQUE INDEX "procedure_risks_version_position_unique" ON "procedure_risks" USING btree ("procedure_version_id","position");--> statement-breakpoint
CREATE INDEX "procedure_risks_version_idx" ON "procedure_risks" USING btree ("procedure_version_id");--> statement-breakpoint
CREATE INDEX "procedure_risks_phase_idx" ON "procedure_risks" USING btree ("phase_id");--> statement-breakpoint
CREATE UNIQUE INDEX "procedure_safety_measures_version_position_unique" ON "procedure_safety_measures" USING btree ("procedure_version_id","position");--> statement-breakpoint
CREATE INDEX "procedure_safety_measures_version_idx" ON "procedure_safety_measures" USING btree ("procedure_version_id");--> statement-breakpoint
CREATE INDEX "procedure_safety_measures_risk_idx" ON "procedure_safety_measures" USING btree ("linked_risk_id");--> statement-breakpoint
CREATE UNIQUE INDEX "technical_domains_org_code_unique" ON "technical_domains" USING btree ("organization_id","code");--> statement-breakpoint
CREATE INDEX "technical_domains_org_position_idx" ON "technical_domains" USING btree ("organization_id","position");--> statement-breakpoint
ALTER TABLE "checklist_items" ADD CONSTRAINT "checklist_items_measurement_threshold_id_measurement_thresholds_id_fk" FOREIGN KEY ("measurement_threshold_id") REFERENCES "public"."measurement_thresholds"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equipment_categories" ADD CONSTRAINT "equipment_categories_technical_domain_id_technical_domains_id_fk" FOREIGN KEY ("technical_domain_id") REFERENCES "public"."technical_domains"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "procedure_steps" ADD CONSTRAINT "procedure_steps_phase_id_procedure_phases_id_fk" FOREIGN KEY ("phase_id") REFERENCES "public"."procedure_phases"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "procedure_steps" ADD CONSTRAINT "procedure_steps_measurement_threshold_id_measurement_thresholds_id_fk" FOREIGN KEY ("measurement_threshold_id") REFERENCES "public"."measurement_thresholds"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "procedures" ADD CONSTRAINT "procedures_technical_domain_id_technical_domains_id_fk" FOREIGN KEY ("technical_domain_id") REFERENCES "public"."technical_domains"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stop_points" ADD CONSTRAINT "stop_points_checklist_item_id_checklist_items_id_fk" FOREIGN KEY ("checklist_item_id") REFERENCES "public"."checklist_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "equipment_categories_domain_idx" ON "equipment_categories" USING btree ("technical_domain_id");--> statement-breakpoint
CREATE UNIQUE INDEX "stop_points_work_order_item_unique" ON "stop_points" USING btree ("work_order_id","checklist_item_id") WHERE "stop_points"."checklist_item_id" IS NOT NULL;