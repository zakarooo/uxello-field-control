-- Incrément 1 — protections d'immuabilité du référentiel de modes opératoires.
-- Les nouvelles tables sont rattachées à une version de procédure.
-- Une version publiée ou archivée reste immuable, y compris ses phases,
-- risques, mesures de sécurité, ressources et revues.

CREATE OR REPLACE FUNCTION protect_published_procedure_version()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status = 'archived' THEN
    RAISE EXCEPTION 'Une version archivée est immuable ; créez une nouvelle version';
  END IF;

  IF OLD.status = 'published' THEN
    IF NEW.status NOT IN ('published', 'archived') THEN
      RAISE EXCEPTION 'Une version publiée ne peut être que publiée ou archivée';
    END IF;

    IF NEW.procedure_id IS DISTINCT FROM OLD.procedure_id
       OR NEW.version_number IS DISTINCT FROM OLD.version_number
       OR NEW.application_date IS DISTINCT FROM OLD.application_date
       OR NEW.summary IS DISTINCT FROM OLD.summary
       OR NEW.objective IS DISTINCT FROM OLD.objective
       OR NEW.scope IS DISTINCT FROM OLD.scope
       OR NEW.installation_type IS DISTINCT FROM OLD.installation_type
       OR NEW.prerequisites IS DISTINCT FROM OLD.prerequisites
       OR NEW.safety_conditions IS DISTINCT FROM OLD.safety_conditions
       OR NEW.return_to_service_conditions IS DISTINCT FROM OLD.return_to_service_conditions
       OR NEW.anomaly_management IS DISTINCT FROM OLD.anomaly_management
       OR NEW.change_reason IS DISTINCT FROM OLD.change_reason
       OR NEW.validated_at IS DISTINCT FROM OLD.validated_at
       OR NEW.suspended_at IS DISTINCT FROM OLD.suspended_at
       OR NEW.suspension_reason IS DISTINCT FROM OLD.suspension_reason
       OR NEW.author_id IS DISTINCT FROM OLD.author_id
       OR NEW.validator_id IS DISTINCT FROM OLD.validator_id
       OR NEW.published_at IS DISTINCT FROM OLD.published_at THEN
      RAISE EXCEPTION 'Le contenu d''une version publiée est immuable ; créez une nouvelle version';
    END IF;

    IF NEW.status = 'archived' AND NEW.archived_at IS NULL THEN
      NEW.archived_at := now();
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION protect_procedure_content_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  target_version_id uuid;
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    target_version_id := OLD.procedure_version_id;
  ELSE
    target_version_id := NEW.procedure_version_id;
  END IF;

  PERFORM assert_procedure_version_mutable(target_version_id);

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS procedure_phases_immutability ON procedure_phases;
CREATE TRIGGER procedure_phases_immutability
BEFORE INSERT OR UPDATE OR DELETE ON procedure_phases
FOR EACH ROW
EXECUTE FUNCTION protect_procedure_content_mutation();

DROP TRIGGER IF EXISTS procedure_risks_immutability ON procedure_risks;
CREATE TRIGGER procedure_risks_immutability
BEFORE INSERT OR UPDATE OR DELETE ON procedure_risks
FOR EACH ROW
EXECUTE FUNCTION protect_procedure_content_mutation();

DROP TRIGGER IF EXISTS procedure_safety_measures_immutability ON procedure_safety_measures;
CREATE TRIGGER procedure_safety_measures_immutability
BEFORE INSERT OR UPDATE OR DELETE ON procedure_safety_measures
FOR EACH ROW
EXECUTE FUNCTION protect_procedure_content_mutation();

DROP TRIGGER IF EXISTS procedure_resources_immutability ON procedure_resources;
CREATE TRIGGER procedure_resources_immutability
BEFORE INSERT OR UPDATE OR DELETE ON procedure_resources
FOR EACH ROW
EXECUTE FUNCTION protect_procedure_content_mutation();

CREATE OR REPLACE FUNCTION protect_procedure_review_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    RAISE EXCEPTION 'Une revue de procédure est immuable après enregistrement';
  END IF;

  PERFORM assert_procedure_version_mutable(NEW.procedure_version_id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS procedure_reviews_immutability ON procedure_reviews;
CREATE TRIGGER procedure_reviews_immutability
BEFORE INSERT OR UPDATE OR DELETE ON procedure_reviews
FOR EACH ROW
EXECUTE FUNCTION protect_procedure_review_mutation();
