CREATE TYPE "public"."checklist_applicability" AS ENUM('pending', 'applicable', 'skipped');--> statement-breakpoint
CREATE TABLE "anomaly_attachments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"anomaly_id" uuid NOT NULL,
	"attachment_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "anomaly_severity_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"equipment_category_id" uuid,
	"label" text NOT NULL,
	"severity" "anomaly_severity" DEFAULT 'medium' NOT NULL,
	"priority" "priority" DEFAULT 'medium' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "corrective_action_attachments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"corrective_action_id" uuid NOT NULL,
	"attachment_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "checklist_items" ADD COLUMN "condition_rule" jsonb;--> statement-breakpoint
ALTER TABLE "checklist_items" ADD COLUMN "condition_label" text;--> statement-breakpoint
ALTER TABLE "checklist_items" ADD COLUMN "applicability_status" "checklist_applicability" DEFAULT 'applicable' NOT NULL;--> statement-breakpoint
ALTER TABLE "checklist_items" ADD COLUMN "skip_reason" text;--> statement-breakpoint
ALTER TABLE "checklist_items" ADD COLUMN "comment_templates" jsonb;--> statement-breakpoint
ALTER TABLE "procedure_steps" ADD COLUMN "condition_rule" jsonb;--> statement-breakpoint
ALTER TABLE "procedure_steps" ADD COLUMN "condition_label" text;--> statement-breakpoint
ALTER TABLE "procedure_steps" ADD COLUMN "comment_templates" jsonb;--> statement-breakpoint
ALTER TABLE "anomaly_attachments" ADD CONSTRAINT "anomaly_attachments_anomaly_id_anomalies_id_fk" FOREIGN KEY ("anomaly_id") REFERENCES "public"."anomalies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anomaly_attachments" ADD CONSTRAINT "anomaly_attachments_attachment_id_attachments_id_fk" FOREIGN KEY ("attachment_id") REFERENCES "public"."attachments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anomaly_severity_rules" ADD CONSTRAINT "anomaly_severity_rules_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anomaly_severity_rules" ADD CONSTRAINT "anomaly_severity_rules_equipment_category_id_equipment_categories_id_fk" FOREIGN KEY ("equipment_category_id") REFERENCES "public"."equipment_categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "corrective_action_attachments" ADD CONSTRAINT "corrective_action_attachments_corrective_action_id_corrective_actions_id_fk" FOREIGN KEY ("corrective_action_id") REFERENCES "public"."corrective_actions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "corrective_action_attachments" ADD CONSTRAINT "corrective_action_attachments_attachment_id_attachments_id_fk" FOREIGN KEY ("attachment_id") REFERENCES "public"."attachments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "anomaly_attachments_unique" ON "anomaly_attachments" USING btree ("anomaly_id","attachment_id");--> statement-breakpoint
CREATE INDEX "anomaly_attachments_anomaly_idx" ON "anomaly_attachments" USING btree ("anomaly_id");--> statement-breakpoint
CREATE INDEX "anomaly_severity_rules_org_idx" ON "anomaly_severity_rules" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "anomaly_severity_rules_category_idx" ON "anomaly_severity_rules" USING btree ("equipment_category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "corrective_action_attachments_unique" ON "corrective_action_attachments" USING btree ("corrective_action_id","attachment_id");--> statement-breakpoint
CREATE INDEX "corrective_action_attachments_action_idx" ON "corrective_action_attachments" USING btree ("corrective_action_id");--> statement-breakpoint
CREATE UNIQUE INDEX "anomalies_checklist_response_unique" ON "anomalies" USING btree ("checklist_response_id");