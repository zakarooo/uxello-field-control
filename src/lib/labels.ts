import { ROLE_DEFINITIONS, type RoleCode } from "./permissions";

export const WORK_ORDER_STATUS_LABELS: Record<string, string> = {
  draft: "Brouillon",
  planned: "Planifiée",
  assigned: "Affectée",
  in_progress: "En cours",
  pending_validation: "À valider",
  validated: "Validée",
  closed: "Clôturée",
  cancelled: "Annulée",
};

export const WORK_ORDER_TYPE_LABELS: Record<string, string> = {
  preventive: "Maintenance préventive",
  corrective: "Maintenance corrective",
  troubleshooting: "Dépannage",
  works: "Travaux et modifications",
  periodic_inspection: "Vérification périodique",
  commissioning: "Mise en service",
};

export const PRIORITY_LABELS: Record<string, string> = {
  low: "Faible",
  medium: "Moyenne",
  high: "Élevée",
  critical: "Critique",
};

export const ANOMALY_STATUS_LABELS: Record<string, string> = {
  open: "Ouverte",
  acknowledged: "Prise en compte",
  action_planned: "Action planifiée",
  in_progress: "En cours",
  resolved: "Résolue",
  validated: "Validée",
  closed: "Fermée",
};

export const SEVERITY_LABELS: Record<string, string> = {
  low: "Faible",
  medium: "Moyenne",
  high: "Élevée",
  critical: "Critique",
};

export const EQUIPMENT_STATUS_LABELS: Record<string, string> = {
  in_service: "En service",
  degraded: "Dégradé",
  out_of_service: "Hors service",
  decommissioned: "Décommissionné",
};

export const PROCEDURE_STATUS_LABELS: Record<string, string> = {
  draft: "Brouillon",
  in_review: "En revue",
  in_technical_review: "En revue technique",
  in_qse_review: "En revue QSE",
  to_correct: "À corriger",
  validated: "Validée",
  published: "Publiée",
  suspended: "Suspendue",
  archived: "Archivée",
};

export const PROCEDURE_PHASE_LABELS: Record<string, string> = {
  preparation: "Préparation",
  safety: "Mise en sécurité",
  execution: "Exécution",
  control: "Contrôle et validation",
  return_to_service: "Remise en service",
};

export const PROCEDURE_STEP_KIND_LABELS: Record<string, string> = {
  action: "Action",
  control: "Contrôle",
  hold_point: "Point d'arrêt",
  verification: "Vérification",
  restoration: "Remise en service",
};

export const PROCEDURE_REVIEW_LEVEL_LABELS: Record<string, string> = {
  technical: "Revue technique",
  qse: "Revue QSE",
};

export const PROCEDURE_REVIEW_DECISION_LABELS: Record<string, string> = {
  approved: "Approuvée",
  rejected: "Refusée",
};

export const PROCEDURE_RESOURCE_TYPE_LABELS: Record<string, string> = {
  tool: "Outillage",
  ppe: "EPI",
  skill: "Compétence",
  habilitation: "Habilitation",
  document: "Document",
};

export const SAFETY_MEASURE_TYPE_LABELS: Record<string, string> = {
  consignation: "Consignation",
  neutralisation: "Neutralisation",
  balisage: "Balisage",
  compensation: "Mesure compensatoire",
  verification: "Vérification",
  coordination: "Coordination exploitant",
};

export const RISK_PROBABILITY_LABELS: Record<string, string> = {
  low: "Faible",
  medium: "Moyenne",
  high: "Élevée",
};

export const CHECKLIST_RESULT_LABELS: Record<string, string> = {
  conforme: "Conforme",
  non_conforme: "Non conforme",
  non_applicable: "Non applicable",
  non_teste: "Non testé",
};

export type ChecklistResult = "conforme" | "non_conforme" | "non_applicable" | "non_teste";

export const MEASUREMENT_RESULT_LABELS: Record<string, string> = {
  within_range: "Dans la plage",
  outside_range: "Hors plage",
  indeterminate: "Indéterminé",
  not_applicable: "Non applicable",
};

export const CORRECTIVE_ACTION_STATUS_LABELS: Record<string, string> = {
  planned: "Planifiée",
  in_progress: "En cours",
  done: "Réalisée",
  verified: "Vérifiée",
  cancelled: "Annulée",
};

export const AUTHORIZATION_STATUS_LABELS: Record<string, string> = {
  requested: "Demandée",
  approved: "Approuvée",
  rejected: "Refusée",
  active: "Active",
  ended: "Terminée",
  restored: "Remise en service",
};

export const AUTHORIZATION_OPERATION_LABELS: Record<string, string> = {
  neutralisation: "Neutralisation",
  inhibition: "Inhibition",
  mise_hors_service: "Mise hors service",
  intervention_critique: "Intervention sur équipement critique",
  essai_securite: "Essai pouvant affecter la sécurité",
  remise_en_service: "Remise en service",
};

export const STOP_POINT_STATUS_LABELS: Record<string, string> = {
  pending: "En attente",
  released: "Levée",
  blocked: "Bloquée",
};

export const ATTACHMENT_KIND_LABELS: Record<string, string> = {
  photo: "Photo",
  document: "Document",
  report: "Rapport",
  signature_proof: "Preuve de signature",
  other: "Autre",
};

export const ROLE_LABELS: Record<string, string> = Object.fromEntries(
  ROLE_DEFINITIONS.map((role) => [role.code, role.name]),
);

export function roleLabel(code: string | RoleCode): string {
  return ROLE_LABELS[code] ?? code;
}

export function labelFor(labels: Record<string, string>, key: string | null | undefined): string {
  if (!key) return "—";
  return labels[key] ?? key;
}

const dateFormatter = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const dateTimeFormatter = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const shortDateFormatter = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit",
  month: "short",
});

export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return dateFormatter.format(date);
}

export function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return dateTimeFormatter.format(date);
}

export function formatShortDate(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return shortDateFormatter.format(date);
}

export function formatPercent(value: number, fractionDigits = 0): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "percent",
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("fr-FR").format(value);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}
