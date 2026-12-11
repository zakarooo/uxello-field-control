ALTER TABLE "anomalies" ADD COLUMN "resolution_validated_at" timestamp with time zone;--> statement-breakpoint
CREATE OR REPLACE FUNCTION prevent_signature_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Les signatures sont immuables : modification ou suppression interdite.';
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER signatures_immutability
  BEFORE UPDATE OR DELETE ON signatures
  FOR EACH ROW EXECUTE FUNCTION prevent_signature_mutation();--> statement-breakpoint
CREATE OR REPLACE FUNCTION guard_validation_transition() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Une validation ne peut pas être supprimée.';
  END IF;
  IF OLD.decision <> 'pending' THEN
    RAISE EXCEPTION 'Une validation déjà décidée est immuable.';
  END IF;
  IF NEW.decision = 'pending' THEN
    RAISE EXCEPTION 'La transition doit aboutir à approved ou rejected.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER validations_transition_guard
  BEFORE UPDATE OR DELETE ON validations
  FOR EACH ROW EXECUTE FUNCTION guard_validation_transition();--> statement-breakpoint
CREATE OR REPLACE FUNCTION protect_report_version_immutability() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.is_archived = false AND EXISTS (
      SELECT 1 FROM reports r WHERE r.id = NEW.report_id AND r.status = 'archived'
    ) THEN
      RAISE EXCEPTION 'Une version non archivée ne peut pas être ajoutée à un rapport archivé.';
    END IF;
    RETURN NEW;
  END IF;
  IF OLD.is_archived OR NEW.is_archived THEN
    RAISE EXCEPTION 'Une version de rapport archivée est immuable.';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
DROP TRIGGER IF EXISTS report_versions_immutability ON report_versions;--> statement-breakpoint
CREATE TRIGGER report_versions_immutability
  BEFORE INSERT OR UPDATE OR DELETE ON report_versions
  FOR EACH ROW EXECUTE FUNCTION protect_report_version_immutability();