export const PERMISSIONS = {
  DASHBOARD_READ: "dashboard:read",
  CUSTOMER_READ: "customer:read",
  CUSTOMER_MANAGE: "customer:manage",
  SITE_READ: "site:read",
  SITE_MANAGE: "site:manage",
  EQUIPMENT_READ: "equipment:read",
  EQUIPMENT_MANAGE: "equipment:manage",
  WORK_ORDER_READ_ALL: "work_order:read_all",
  WORK_ORDER_READ_BU: "work_order:read_bu",
  WORK_ORDER_READ_SITE: "work_order:read_site",
  WORK_ORDER_READ_ASSIGNED: "work_order:read_assigned",
  WORK_ORDER_MANAGE: "work_order:manage",
  WORK_ORDER_EXECUTE: "work_order:execute",
  PROCEDURE_READ: "procedure:read",
  PROCEDURE_MANAGE: "procedure:manage",
  PROCEDURE_AUTHOR: "procedure:author",
  PROCEDURE_REVIEW_TECHNICAL: "procedure:review_technical",
  PROCEDURE_REVIEW_QSE: "procedure:review_qse",
  PROCEDURE_PUBLISH: "procedure:publish",
  PROCEDURE_SUSPEND: "procedure:suspend",
  ANOMALY_READ: "anomaly:read",
  ANOMALY_CREATE: "anomaly:create",
  ANOMALY_MANAGE: "anomaly:manage",
  AUTHORIZATION_READ: "authorization:read",
  AUTHORIZATION_APPROVE: "authorization:approve",
  VALIDATION_PERFORM: "validation:perform",
  REPORT_READ: "report:read",
  REPORT_GENERATE: "report:generate",
  STATS_READ: "stats:read",
  ADMIN_MANAGE: "admin:manage",
  AUDIT_READ: "audit:read",
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const PERMISSION_DEFINITIONS: ReadonlyArray<{
  code: PermissionCode;
  resource: string;
  action: string;
  description: string;
}> = [
  { code: PERMISSIONS.DASHBOARD_READ, resource: "dashboard", action: "read", description: "Consulter le tableau de bord" },
  { code: PERMISSIONS.CUSTOMER_READ, resource: "customer", action: "read", description: "Consulter les clients" },
  { code: PERMISSIONS.CUSTOMER_MANAGE, resource: "customer", action: "manage", description: "Gérer les clients" },
  { code: PERMISSIONS.SITE_READ, resource: "site", action: "read", description: "Consulter les sites" },
  { code: PERMISSIONS.SITE_MANAGE, resource: "site", action: "manage", description: "Gérer les sites" },
  { code: PERMISSIONS.EQUIPMENT_READ, resource: "equipment", action: "read", description: "Consulter le patrimoine" },
  { code: PERMISSIONS.EQUIPMENT_MANAGE, resource: "equipment", action: "manage", description: "Gérer le patrimoine" },
  { code: PERMISSIONS.WORK_ORDER_READ_ALL, resource: "work_order", action: "read_all", description: "Consulter toutes les interventions de l'organisation" },
  { code: PERMISSIONS.WORK_ORDER_READ_BU, resource: "work_order", action: "read_bu", description: "Consulter les interventions de son entité" },
  { code: PERMISSIONS.WORK_ORDER_READ_SITE, resource: "work_order", action: "read_site", description: "Consulter les interventions de ses sites" },
  { code: PERMISSIONS.WORK_ORDER_READ_ASSIGNED, resource: "work_order", action: "read_assigned", description: "Consulter les interventions qui lui sont affectées" },
  { code: PERMISSIONS.WORK_ORDER_MANAGE, resource: "work_order", action: "manage", description: "Créer et planifier des interventions" },
  { code: PERMISSIONS.WORK_ORDER_EXECUTE, resource: "work_order", action: "execute", description: "Exécuter une intervention" },
  { code: PERMISSIONS.PROCEDURE_READ, resource: "procedure", action: "read", description: "Consulter les procédures" },
  { code: PERMISSIONS.PROCEDURE_MANAGE, resource: "procedure", action: "manage", description: "Gérer et valider les procédures" },
  { code: PERMISSIONS.PROCEDURE_AUTHOR, resource: "procedure", action: "author", description: "Rédiger et modifier un brouillon de mode opératoire" },
  { code: PERMISSIONS.PROCEDURE_REVIEW_TECHNICAL, resource: "procedure", action: "review_technical", description: "Valider techniquement un mode opératoire" },
  { code: PERMISSIONS.PROCEDURE_REVIEW_QSE, resource: "procedure", action: "review_qse", description: "Valider les risques, mesures de prévention et la conformité documentaire" },
  { code: PERMISSIONS.PROCEDURE_PUBLISH, resource: "procedure", action: "publish", description: "Publier ou diffuser un mode opératoire validé" },
  { code: PERMISSIONS.PROCEDURE_SUSPEND, resource: "procedure", action: "suspend", description: "Suspendre un mode opératoire publié" },
  { code: PERMISSIONS.ANOMALY_READ, resource: "anomaly", action: "read", description: "Consulter les anomalies" },
  { code: PERMISSIONS.ANOMALY_CREATE, resource: "anomaly", action: "create", description: "Déclarer une anomalie" },
  { code: PERMISSIONS.ANOMALY_MANAGE, resource: "anomaly", action: "manage", description: "Piloter les anomalies et actions correctives" },
  { code: PERMISSIONS.AUTHORIZATION_READ, resource: "authorization", action: "read", description: "Consulter les autorisations et points d'arrêt" },
  { code: PERMISSIONS.AUTHORIZATION_APPROVE, resource: "authorization", action: "approve", description: "Approuver une opération sensible" },
  { code: PERMISSIONS.VALIDATION_PERFORM, resource: "validation", action: "perform", description: "Valider une intervention ou un rapport" },
  { code: PERMISSIONS.REPORT_READ, resource: "report", action: "read", description: "Consulter les rapports" },
  { code: PERMISSIONS.REPORT_GENERATE, resource: "report", action: "generate", description: "Générer et archiver les rapports" },
  { code: PERMISSIONS.STATS_READ, resource: "stats", action: "read", description: "Consulter les statistiques" },
  { code: PERMISSIONS.ADMIN_MANAGE, resource: "admin", action: "manage", description: "Administrer l'organisation" },
  { code: PERMISSIONS.AUDIT_READ, resource: "audit", action: "read", description: "Consulter le journal d'audit" },
] as const;

export type RoleCode =
  | "admin"
  | "qse"
  | "director"
  | "business_manager"
  | "works_supervisor"
  | "site_manager"
  | "team_lead"
  | "technician"
  | "verifier"
  | "client_site_rep";

export type RoleDefinition = {
  code: RoleCode;
  name: string;
  description: string;
  level: number;
  permissions: readonly PermissionCode[];
};

export const ROLE_DEFINITIONS: readonly RoleDefinition[] = [
  {
    code: "admin",
    name: "Administrateur général",
    description: "Administre l'organisation, les comptes, les rôles et les paramètres.",
    level: 100,
    permissions: Object.values(PERMISSIONS),
  },
  {
    code: "qse",
    name: "Responsable méthodes / QSE",
    description: "Pilote le référentiel, les procédures, la qualité et les indicateurs.",
    level: 85,
    permissions: [
      PERMISSIONS.DASHBOARD_READ,
      PERMISSIONS.CUSTOMER_READ,
      PERMISSIONS.SITE_READ,
      PERMISSIONS.EQUIPMENT_READ,
      PERMISSIONS.WORK_ORDER_READ_ALL,
      PERMISSIONS.PROCEDURE_READ,
      PERMISSIONS.PROCEDURE_MANAGE,
      PERMISSIONS.PROCEDURE_AUTHOR,
      PERMISSIONS.PROCEDURE_REVIEW_QSE,
      PERMISSIONS.PROCEDURE_SUSPEND,
      PERMISSIONS.ANOMALY_READ,
      PERMISSIONS.ANOMALY_MANAGE,
      PERMISSIONS.AUTHORIZATION_READ,
      PERMISSIONS.VALIDATION_PERFORM,
      PERMISSIONS.REPORT_READ,
      PERMISSIONS.REPORT_GENERATE,
      PERMISSIONS.STATS_READ,
      PERMISSIONS.AUDIT_READ,
    ],
  },
  {
    code: "director",
    name: "Directeur d'entité",
    description: "Supervise l'activité de l'entité et valide les opérations sensibles.",
    level: 90,
    permissions: [
      PERMISSIONS.DASHBOARD_READ,
      PERMISSIONS.CUSTOMER_READ,
      PERMISSIONS.SITE_READ,
      PERMISSIONS.EQUIPMENT_READ,
      PERMISSIONS.WORK_ORDER_READ_ALL,
      PERMISSIONS.PROCEDURE_READ,
      PERMISSIONS.PROCEDURE_PUBLISH,
      PERMISSIONS.PROCEDURE_SUSPEND,
      PERMISSIONS.ANOMALY_READ,
      PERMISSIONS.AUTHORIZATION_READ,
      PERMISSIONS.AUTHORIZATION_APPROVE,
      PERMISSIONS.VALIDATION_PERFORM,
      PERMISSIONS.REPORT_READ,
      PERMISSIONS.STATS_READ,
      PERMISSIONS.AUDIT_READ,
    ],
  },
  {
    code: "business_manager",
    name: "Responsable d'affaires",
    description: "Gère les affaires, les interventions et la relation client de son entité.",
    level: 70,
    permissions: [
      PERMISSIONS.DASHBOARD_READ,
      PERMISSIONS.CUSTOMER_READ,
      PERMISSIONS.CUSTOMER_MANAGE,
      PERMISSIONS.SITE_READ,
      PERMISSIONS.SITE_MANAGE,
      PERMISSIONS.EQUIPMENT_READ,
      PERMISSIONS.EQUIPMENT_MANAGE,
      PERMISSIONS.WORK_ORDER_READ_BU,
      PERMISSIONS.WORK_ORDER_MANAGE,
      PERMISSIONS.PROCEDURE_READ,
      PERMISSIONS.PROCEDURE_AUTHOR,
      PERMISSIONS.PROCEDURE_REVIEW_TECHNICAL,
      PERMISSIONS.ANOMALY_READ,
      PERMISSIONS.ANOMALY_MANAGE,
      PERMISSIONS.AUTHORIZATION_READ,
      PERMISSIONS.AUTHORIZATION_APPROVE,
      PERMISSIONS.VALIDATION_PERFORM,
      PERMISSIONS.REPORT_READ,
      PERMISSIONS.REPORT_GENERATE,
      PERMISSIONS.STATS_READ,
    ],
  },
  {
    code: "works_supervisor",
    name: "Conducteur de travaux",
    description: "Planifie et suit les interventions de son entité.",
    level: 60,
    permissions: [
      PERMISSIONS.DASHBOARD_READ,
      PERMISSIONS.CUSTOMER_READ,
      PERMISSIONS.SITE_READ,
      PERMISSIONS.EQUIPMENT_READ,
      PERMISSIONS.WORK_ORDER_READ_BU,
      PERMISSIONS.WORK_ORDER_MANAGE,
      PERMISSIONS.WORK_ORDER_EXECUTE,
      PERMISSIONS.PROCEDURE_READ,
      PERMISSIONS.PROCEDURE_AUTHOR,
      PERMISSIONS.PROCEDURE_REVIEW_TECHNICAL,
      PERMISSIONS.ANOMALY_READ,
      PERMISSIONS.ANOMALY_CREATE,
      PERMISSIONS.ANOMALY_MANAGE,
      PERMISSIONS.AUTHORIZATION_READ,
      PERMISSIONS.REPORT_READ,
      PERMISSIONS.STATS_READ,
    ],
  },
  {
    code: "site_manager",
    name: "Chef de chantier",
    description: "Organise l'exécution sur le terrain et encadre les équipes.",
    level: 55,
    permissions: [
      PERMISSIONS.DASHBOARD_READ,
      PERMISSIONS.SITE_READ,
      PERMISSIONS.EQUIPMENT_READ,
      PERMISSIONS.WORK_ORDER_READ_BU,
      PERMISSIONS.WORK_ORDER_MANAGE,
      PERMISSIONS.WORK_ORDER_EXECUTE,
      PERMISSIONS.PROCEDURE_READ,
      PERMISSIONS.ANOMALY_READ,
      PERMISSIONS.ANOMALY_CREATE,
      PERMISSIONS.ANOMALY_MANAGE,
      PERMISSIONS.AUTHORIZATION_READ,
      PERMISSIONS.REPORT_READ,
    ],
  },
  {
    code: "team_lead",
    name: "Chef d'équipe",
    description: "Encadre une équipe et réalise les contrôles affectés.",
    level: 40,
    permissions: [
      PERMISSIONS.DASHBOARD_READ,
      PERMISSIONS.SITE_READ,
      PERMISSIONS.EQUIPMENT_READ,
      PERMISSIONS.WORK_ORDER_READ_ASSIGNED,
      PERMISSIONS.WORK_ORDER_EXECUTE,
      PERMISSIONS.PROCEDURE_READ,
      PERMISSIONS.ANOMALY_READ,
      PERMISSIONS.ANOMALY_CREATE,
      PERMISSIONS.AUTHORIZATION_READ,
      PERMISSIONS.REPORT_READ,
    ],
  },
  {
    code: "technician",
    name: "Technicien",
    description: "Réalise les contrôles et saisit les relevés sur le terrain.",
    level: 20,
    permissions: [
      PERMISSIONS.DASHBOARD_READ,
      PERMISSIONS.SITE_READ,
      PERMISSIONS.EQUIPMENT_READ,
      PERMISSIONS.WORK_ORDER_READ_ASSIGNED,
      PERMISSIONS.WORK_ORDER_EXECUTE,
      PERMISSIONS.PROCEDURE_READ,
      PERMISSIONS.ANOMALY_READ,
      PERMISSIONS.ANOMALY_CREATE,
      PERMISSIONS.REPORT_READ,
    ],
  },
  {
    code: "verifier",
    name: "Vérificateur",
    description: "Contrôle la qualité des interventions et des rapports.",
    level: 50,
    permissions: [
      PERMISSIONS.DASHBOARD_READ,
      PERMISSIONS.CUSTOMER_READ,
      PERMISSIONS.SITE_READ,
      PERMISSIONS.EQUIPMENT_READ,
      PERMISSIONS.WORK_ORDER_READ_ALL,
      PERMISSIONS.PROCEDURE_READ,
      PERMISSIONS.ANOMALY_READ,
      PERMISSIONS.VALIDATION_PERFORM,
      PERMISSIONS.REPORT_READ,
      PERMISSIONS.STATS_READ,
      PERMISSIONS.AUDIT_READ,
    ],
  },
  {
    code: "client_site_rep",
    name: "Responsable du site client",
    description: "Consulte les interventions et rapports de ses sites.",
    level: 10,
    permissions: [
      PERMISSIONS.DASHBOARD_READ,
      PERMISSIONS.SITE_READ,
      PERMISSIONS.WORK_ORDER_READ_SITE,
      PERMISSIONS.REPORT_READ,
    ],
  },
] as const;

export function hasPermission(
  permissions: ReadonlySet<string> | readonly string[],
  permission: PermissionCode,
): boolean {
  return Array.isArray(permissions)
    ? permissions.includes(permission)
    : (permissions as ReadonlySet<string>).has(permission);
}

export function hasAnyPermission(
  permissions: ReadonlySet<string> | readonly string[],
  required: readonly PermissionCode[],
): boolean {
  return required.some((permission) => hasPermission(permissions, permission));
}
