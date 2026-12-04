-- Protège les étapes et documents d'une version de procédure publiée ou archivée.
CREATE OR REPLACE FUNCTION assert_procedure_version_mutable(target_version_id uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  version_status text;
BEGIN
  SELECT status::text INTO version_status
  FROM procedure_versions
  WHERE id = target_version_id;

  IF version_status IN ('published', 'archived') THEN
    RAISE EXCEPTION 'Une version publiée ou archivée est immuable : étapes et documents ne peuvent plus être modifiés';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION protect_procedure_step_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    PERFORM assert_procedure_version_mutable(OLD.procedure_version_id);
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    PERFORM assert_procedure_version_mutable(NEW.procedure_version_id);
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS procedure_steps_immutability ON procedure_steps;
CREATE TRIGGER procedure_steps_immutability
BEFORE INSERT OR UPDATE OR DELETE ON procedure_steps
FOR EACH ROW
EXECUTE FUNCTION protect_procedure_step_mutation();

CREATE OR REPLACE FUNCTION protect_procedure_document_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    PERFORM assert_procedure_version_mutable(OLD.procedure_version_id);
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    PERFORM assert_procedure_version_mutable(NEW.procedure_version_id);
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS procedure_documents_immutability ON procedure_documents;
CREATE TRIGGER procedure_documents_immutability
BEFORE INSERT OR UPDATE OR DELETE ON procedure_documents
FOR EACH ROW
EXECUTE FUNCTION protect_procedure_document_mutation();
