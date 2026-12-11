-- Correction : une mise à jour de contenu sur une version suspendue doit être
-- évaluée par la règle d'immuabilité du contenu, pas rejetée comme une
-- transition de statut invalide. Le statut inchangé reste autorisé.

CREATE OR REPLACE FUNCTION protect_published_procedure_version()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status = 'archived' THEN
    RAISE EXCEPTION 'Une version archivée est immuable ; créez une nouvelle version';
  END IF;

  IF OLD.status IN ('published', 'suspended') THEN
    IF OLD.status = 'published' AND NEW.status NOT IN ('published', 'suspended', 'archived') THEN
      RAISE EXCEPTION 'Une version publiée ne peut être que publiée, suspendue ou archivée';
    END IF;

    IF OLD.status = 'suspended' AND NEW.status NOT IN ('suspended', 'published', 'archived') THEN
      RAISE EXCEPTION 'Une version suspendue ne peut être que suspendue, remise en service ou archivée';
    END IF;

    IF NEW.procedure_id IS DISTINCT FROM OLD.procedure_id
       OR NEW.version_number IS DISTINCT FROM OLD.version_number
       OR NEW.review_cycle IS DISTINCT FROM OLD.review_cycle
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
       OR NEW.author_id IS DISTINCT FROM OLD.author_id
       OR NEW.validator_id IS DISTINCT FROM OLD.validator_id
       OR NEW.published_at IS DISTINCT FROM OLD.published_at THEN
      RAISE EXCEPTION 'Le contenu d''une version publiée est immuable ; créez une nouvelle version';
    END IF;

    IF (NEW.suspended_at IS DISTINCT FROM OLD.suspended_at
        OR NEW.suspension_reason IS DISTINCT FROM OLD.suspension_reason)
       AND NEW.status NOT IN ('suspended')
       AND OLD.status NOT IN ('suspended') THEN
      RAISE EXCEPTION 'Les métadonnées de suspension ne peuvent être modifiées que lors d''une suspension ou d''une reprise';
    END IF;

    IF NEW.status = 'archived' AND NEW.archived_at IS NULL THEN
      NEW.archived_at := now();
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
