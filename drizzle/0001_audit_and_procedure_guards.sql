-- Garde-fous d'intégrité et de sécurité appliqués après le schéma initial.

-- 1. Journal d'audit append-only -------------------------------------------------
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs est append-only : modification ou suppression interdite';
END;
$$;

DROP TRIGGER IF EXISTS audit_logs_no_update_delete ON audit_logs;
CREATE TRIGGER audit_logs_no_update_delete
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW
EXECUTE FUNCTION prevent_audit_log_mutation();

-- 2. Versions de procédures publiées immuables ----------------------------------
CREATE OR REPLACE FUNCTION protect_published_procedure_version()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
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

DROP TRIGGER IF EXISTS procedure_versions_protect_published ON procedure_versions;
CREATE TRIGGER procedure_versions_protect_published
BEFORE UPDATE ON procedure_versions
FOR EACH ROW
EXECUTE FUNCTION protect_published_procedure_version();

CREATE OR REPLACE FUNCTION prevent_published_procedure_version_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status IN ('published', 'archived') THEN
    RAISE EXCEPTION 'Une version publiée ou archivée ne peut pas être supprimée';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS procedure_versions_no_delete ON procedure_versions;
CREATE TRIGGER procedure_versions_no_delete
BEFORE DELETE ON procedure_versions
FOR EACH ROW
EXECUTE FUNCTION prevent_published_procedure_version_delete();

-- 3. Droits du rôle applicatif ---------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'uxello_app') THEN
    GRANT USAGE ON SCHEMA public TO uxello_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO uxello_app;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO uxello_app;

    -- Le journal d'audit est en lecture/écriture seule, jamais modifiable.
    REVOKE ALL ON audit_logs FROM uxello_app;
    GRANT SELECT, INSERT ON audit_logs TO uxello_app;
  END IF;
END;
$$;
