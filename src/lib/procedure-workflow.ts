import { hasPermission, PERMISSIONS, type PermissionCode } from "@/lib/permissions";
import type { Actor } from "@/server/auth/actor";

function actorHas(actor: Actor, permission: PermissionCode): boolean {
  return hasPermission(actor.permissions, permission);
}

export const PROCEDURE_PHASE_KEYS = [
  "preparation",
  "safety",
  "execution",
  "control",
  "return_to_service",
] as const;

export const EDITABLE_PROCEDURE_STATUSES = new Set(["draft", "to_correct"]);

export function canAuthorProcedure(actor: Actor): boolean {
  return (
    actorHas(actor, PERMISSIONS.PROCEDURE_MANAGE) ||
    actorHas(actor, PERMISSIONS.PROCEDURE_AUTHOR)
  );
}

export function canReviewTechnical(actor: Actor): boolean {
  return actorHas(actor, PERMISSIONS.PROCEDURE_REVIEW_TECHNICAL);
}

export function canReviewQse(actor: Actor): boolean {
  return actorHas(actor, PERMISSIONS.PROCEDURE_REVIEW_QSE);
}

export function canPublishProcedure(actor: Actor): boolean {
  return actorHas(actor, PERMISSIONS.PROCEDURE_PUBLISH);
}

export function canSuspendProcedure(actor: Actor): boolean {
  return actorHas(actor, PERMISSIONS.PROCEDURE_SUSPEND);
}
