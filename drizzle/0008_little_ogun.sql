CREATE TABLE "validation_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"level" text NOT NULL,
	"label" text NOT NULL,
	"position" integer NOT NULL,
	"role_code" text,
	"critical_only" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "validations" ADD COLUMN "label" text;--> statement-breakpoint
ALTER TABLE "validations" ADD COLUMN "position" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "validations" ADD COLUMN "validation_cycle" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "validation_rules" ADD CONSTRAINT "validation_rules_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "validation_rules_org_level_unique" ON "validation_rules" USING btree ("organization_id","level");--> statement-breakpoint
CREATE INDEX "validation_rules_org_position_idx" ON "validation_rules" USING btree ("organization_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "reports_org_work_order_unique" ON "reports" USING btree ("organization_id","work_order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "signatures_validation_unique" ON "signatures" USING btree ("validation_id");--> statement-breakpoint
CREATE UNIQUE INDEX "validations_work_order_level_cycle_unique" ON "validations" USING btree ("work_order_id","level","validation_cycle");--> statement-breakpoint
CREATE OR REPLACE FUNCTION protect_report_version_immutability() RETURNS trigger AS $$
BEGIN
  IF OLD.is_archived THEN
    RAISE EXCEPTION 'Une version de rapport archivée est immuable.';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER report_versions_immutability
  BEFORE UPDATE OR DELETE ON report_versions
  FOR EACH ROW EXECUTE FUNCTION protect_report_version_immutability();