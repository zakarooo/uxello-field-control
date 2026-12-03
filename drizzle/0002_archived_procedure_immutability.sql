-- Une version archivée est également immuable.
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
