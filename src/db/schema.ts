import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/* -------------------------------------------------------------------------- */
/* Énumérations métier                                                        */
/* -------------------------------------------------------------------------- */

export const userStatusEnum = pgEnum("user_status", ["active", "invited", "suspended"]);

export const workOrderTypeEnum = pgEnum("work_order_type", [
  "preventive",
  "corrective",
  "troubleshooting",
  "works",
  "periodic_inspection",
  "commissioning",
]);

export const workOrderStatusEnum = pgEnum("work_order_status", [
  "draft",
  "planned",
  "assigned",
  "in_progress",
  "pending_validation",
  "validated",
  "closed",
  "cancelled",
]);

export const priorityEnum = pgEnum("priority", ["low", "medium", "high", "critical"]);

export const equipmentStatusEnum = pgEnum("equipment_status", [
  "in_service",
  "degraded",
  "out_of_service",
  "decommissioned",
]);

export const procedureStatusEnum = pgEnum("procedure_status", [
  "draft",
  "in_review",
  "in_technical_review",
  "in_qse_review",
  "to_correct",
  "validated",
  "published",
  "suspended",
  "archived",
]);

export const checklistResultEnum = pgEnum("checklist_result", [
  "conforme",
  "non_conforme",
  "non_applicable",
  "non_teste",
]);

export const checklistApplicabilityEnum = pgEnum("checklist_applicability", [
  "pending",
  "applicable",
  "skipped",
]);

export const anomalySeverityEnum = pgEnum("anomaly_severity", [
  "low",
  "medium",
  "high",
  "critical",
]);

export const anomalyStatusEnum = pgEnum("anomaly_status", [
  "open",
  "acknowledged",
  "action_planned",
  "in_progress",
  "resolved",
  "validated",
  "closed",
]);

export const correctiveActionStatusEnum = pgEnum("corrective_action_status", [
  "planned",
  "in_progress",
  "done",
  "verified",
  "cancelled",
]);

export const authorizationStatusEnum = pgEnum("authorization_status", [
  "requested",
  "approved",
  "rejected",
  "active",
  "ended",
  "restored",
]);

export const stopPointStatusEnum = pgEnum("stop_point_status", [
  "pending",
  "released",
  "blocked",
]);

export const validationDecisionEnum = pgEnum("validation_decision", [
  "pending",
  "approved",
  "rejected",
]);

export const signatureDecisionEnum = pgEnum("signature_decision", [
  "approved",
  "rejected",
  "acknowledged",
]);

export const reportStatusEnum = pgEnum("report_status", ["draft", "generated", "archived"]);

export const attachmentKindEnum = pgEnum("attachment_kind", [
  "photo",
  "document",
  "report",
  "signature_proof",
  "other",
]);

export const measurementResultEnum = pgEnum("measurement_result", [
  "within_range",
  "outside_range",
  "indeterminate",
  "not_applicable",
]);

export const auditActionEnum = pgEnum("audit_action", [
  "create",
  "update",
  "delete",
  "login",
  "login_failed",
  "logout",
  "validate",
  "authorize",
  "sync",
  "generate",
  "download",
]);

export const procedurePhaseEnum = pgEnum("procedure_phase", [
  "preparation",
  "safety",
  "execution",
  "control",
  "return_to_service",
]);

export const procedureStepKindEnum = pgEnum("procedure_step_kind", [
  "action",
  "control",
  "hold_point",
  "verification",
  "restoration",
]);

export const procedureReviewLevelEnum = pgEnum("procedure_review_level", [
  "technical",
  "qse",
]);

export const procedureReviewDecisionEnum = pgEnum("procedure_review_decision", [
  "approved",
  "rejected",
]);

export const procedureResourceTypeEnum = pgEnum("procedure_resource_type", [
  "tool",
  "ppe",
  "skill",
  "habilitation",
  "document",
]);

export const safetyMeasureTypeEnum = pgEnum("safety_measure_type", [
  "consignation",
  "neutralisation",
  "balisage",
  "compensation",
  "verification",
  "coordination",
]);

export const riskProbabilityEnum = pgEnum("risk_probability", [
  "low",
  "medium",
  "high",
]);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
};

/* -------------------------------------------------------------------------- */
/* Organisation et identité                                                   */
/* -------------------------------------------------------------------------- */

export const organizations = pgTable(
  "organizations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    legalName: text("legal_name"),
    isDemo: boolean("is_demo").notNull().default(false),
    ...timestamps,
  },
  (t) => [uniqueIndex("organizations_slug_unique").on(t.slug)],
);

export const businessUnits = pgTable(
  "business_units",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    code: text("code").notNull(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("business_units_org_code_unique").on(t.organizationId, t.code),
    index("business_units_org_idx").on(t.organizationId),
  ],
);

/**
 * Table d'identité compatible better-auth.
 * Les champs métier (fonction, téléphone, statut) sont volontairement séparés
 * des champs d'authentification.
 */
export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    jobTitle: text("job_title"),
    phone: text("phone"),
    status: userStatusEnum("status").notNull().default("active"),
    ...timestamps,
  },
  (t) => [uniqueIndex("users_email_unique").on(t.email)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("sessions_token_unique").on(t.token),
    index("sessions_user_idx").on(t.userId),
  ],
);

export const accounts = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("accounts_provider_account_unique").on(t.providerId, t.accountId),
    index("accounts_user_idx").on(t.userId),
  ],
);

export const verifications = pgTable(
  "verifications",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (t) => [index("verifications_identifier_idx").on(t.identifier)],
);

export const roles = pgTable(
  "roles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    level: integer("level").notNull().default(0),
    isSystem: boolean("is_system").notNull().default(true),
    createdAt: timestamps.createdAt,
  },
  (t) => [uniqueIndex("roles_code_unique").on(t.code)],
);

export const permissions = pgTable(
  "permissions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull(),
    resource: text("resource").notNull(),
    action: text("action").notNull(),
    description: text("description"),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    uniqueIndex("permissions_code_unique").on(t.code),
    index("permissions_resource_idx").on(t.resource),
  ],
);

export const rolePermissions = pgTable(
  "role_permissions",
  {
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionId: uuid("permission_id")
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.roleId, t.permissionId] })],
);

export const memberships = pgTable(
  "memberships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    businessUnitId: uuid("business_unit_id").references(() => businessUnits.id, {
      onDelete: "set null",
    }),
    isActive: boolean("is_active").notNull().default(true),
    ...timestamps,
  },
  (t) => [
    index("memberships_user_idx").on(t.userId),
    index("memberships_org_bu_idx").on(t.organizationId, t.businessUnitId),
  ],
);

export const membershipRoles = pgTable(
  "membership_roles",
  {
    membershipId: uuid("membership_id")
      .notNull()
      .references(() => memberships.id, { onDelete: "cascade" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.membershipId, t.roleId] })],
);

/* -------------------------------------------------------------------------- */
/* Clients, sites et patrimoine                                               */
/* -------------------------------------------------------------------------- */

export const customers = pgTable(
  "customers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    businessUnitId: uuid("business_unit_id").references(() => businessUnits.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    code: text("code").notNull(),
    contactEmail: text("contact_email"),
    contactPhone: text("contact_phone"),
    address: text("address"),
    isDemo: boolean("is_demo").notNull().default(false),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("customers_org_code_unique").on(t.organizationId, t.code),
    index("customers_org_idx").on(t.organizationId),
    index("customers_bu_idx").on(t.businessUnitId),
  ],
);

export const sites = pgTable(
  "sites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    businessUnitId: uuid("business_unit_id").references(() => businessUnits.id, {
      onDelete: "set null",
    }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    code: text("code").notNull(),
    address: text("address"),
    postalCode: text("postal_code"),
    city: text("city"),
    accessNotes: text("access_notes"),
    isDemo: boolean("is_demo").notNull().default(false),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("sites_org_code_unique").on(t.organizationId, t.code),
    index("sites_customer_idx").on(t.customerId),
    index("sites_org_bu_idx").on(t.organizationId, t.businessUnitId),
  ],
);

export const userSiteAssignments = pgTable(
  "user_site_assignments",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    siteId: uuid("site_id")
      .notNull()
      .references(() => sites.id, { onDelete: "cascade" }),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.siteId] }),
    index("user_site_assignments_site_idx").on(t.siteId),
  ],
);

export const buildings = pgTable(
  "buildings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    siteId: uuid("site_id")
      .notNull()
      .references(() => sites.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    code: text("code").notNull(),
    levels: integer("levels"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("buildings_site_code_unique").on(t.siteId, t.code),
    index("buildings_site_idx").on(t.siteId),
  ],
);

export const zones = pgTable(
  "zones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    buildingId: uuid("building_id")
      .notNull()
      .references(() => buildings.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    code: text("code").notNull(),
    zoneType: text("zone_type"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("zones_building_code_unique").on(t.buildingId, t.code),
    index("zones_building_idx").on(t.buildingId),
  ],
);

export const contacts = pgTable(
  "contacts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    siteId: uuid("site_id").references(() => sites.id, { onDelete: "set null" }),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    role: text("role"),
    email: text("email"),
    phone: text("phone"),
    isPrimary: boolean("is_primary").notNull().default(false),
    ...timestamps,
  },
  (t) => [
    index("contacts_customer_idx").on(t.customerId),
    index("contacts_site_idx").on(t.siteId),
  ],
);

export const technicalDomains = pgTable(
  "technical_domains",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    label: text("label").notNull(),
    description: text("description"),
    position: integer("position").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("technical_domains_org_code_unique").on(t.organizationId, t.code),
    index("technical_domains_org_position_idx").on(t.organizationId, t.position),
  ],
);

export const equipmentCategories = pgTable(
  "equipment_categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").references(() => organizations.id, {
      onDelete: "cascade",
    }),
    technicalDomainId: uuid("technical_domain_id").references(() => technicalDomains.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    code: text("code").notNull(),
    family: text("family").notNull(),
    description: text("description"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("equipment_categories_code_unique").on(t.code),
    index("equipment_categories_domain_idx").on(t.technicalDomainId),
  ],
);

export const equipment = pgTable(
  "equipment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    siteId: uuid("site_id")
      .notNull()
      .references(() => sites.id, { onDelete: "cascade" }),
    buildingId: uuid("building_id").references(() => buildings.id, { onDelete: "set null" }),
    zoneId: uuid("zone_id").references(() => zones.id, { onDelete: "set null" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => equipmentCategories.id, { onDelete: "restrict" }),
    internalRef: text("internal_ref").notNull(),
    serialNumber: text("serial_number"),
    brand: text("brand"),
    model: text("model"),
    locationNote: text("location_note"),
    installedAt: date("installed_at"),
    status: equipmentStatusEnum("status").notNull().default("in_service"),
    qrToken: text("qr_token"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("equipment_org_ref_unique").on(t.organizationId, t.internalRef),
    uniqueIndex("equipment_qr_token_unique").on(t.qrToken),
    index("equipment_site_idx").on(t.siteId),
    index("equipment_category_idx").on(t.categoryId),
  ],
);

export const attachments = pgTable(
  "attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    uploadedBy: text("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    kind: attachmentKindEnum("kind").notNull(),
    fileName: text("file_name").notNull(),
    storageKey: text("storage_key").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    sha256: text("sha256").notNull(),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    uniqueIndex("attachments_storage_key_unique").on(t.storageKey),
    index("attachments_org_idx").on(t.organizationId),
  ],
);

export const equipmentDocuments = pgTable(
  "equipment_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    equipmentId: uuid("equipment_id")
      .notNull()
      .references(() => equipment.id, { onDelete: "cascade" }),
    attachmentId: uuid("attachment_id")
      .notNull()
      .references(() => attachments.id, { onDelete: "cascade" }),
    documentType: text("document_type").notNull(),
    title: text("title").notNull(),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    uniqueIndex("equipment_documents_equipment_attachment_unique").on(
      t.equipmentId,
      t.attachmentId,
    ),
    index("equipment_documents_equipment_idx").on(t.equipmentId),
  ],
);

/* -------------------------------------------------------------------------- */
/* Référentiel procédures                                                     */
/* -------------------------------------------------------------------------- */

export const procedures = pgTable(
  "procedures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    reference: text("reference").notNull(),
    title: text("title").notNull(),
    technicalDomainId: uuid("technical_domain_id").references(() => technicalDomains.id, {
      onDelete: "set null",
    }),
    equipmentCategoryId: uuid("equipment_category_id").references(() => equipmentCategories.id, {
      onDelete: "set null",
    }),
    interventionType: workOrderTypeEnum("intervention_type").notNull(),
    status: procedureStatusEnum("status").notNull().default("draft"),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("procedures_org_reference_unique").on(t.organizationId, t.reference),
    index("procedures_org_idx").on(t.organizationId),
  ],
);

export const procedureVersions = pgTable(
  "procedure_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    procedureId: uuid("procedure_id")
      .notNull()
      .references(() => procedures.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    status: procedureStatusEnum("status").notNull().default("draft"),
    reviewCycle: integer("review_cycle").notNull().default(1),
    applicationDate: date("application_date"),
    authorId: text("author_id").references(() => users.id, { onDelete: "set null" }),
    validatorId: text("validator_id").references(() => users.id, { onDelete: "set null" }),
    summary: text("summary"),
    objective: text("objective"),
    scope: text("scope"),
    installationType: text("installation_type"),
    prerequisites: text("prerequisites"),
    safetyConditions: text("safety_conditions"),
    returnToServiceConditions: text("return_to_service_conditions"),
    anomalyManagement: text("anomaly_management"),
    changeReason: text("change_reason"),
    validatedAt: timestamp("validated_at", { withTimezone: true }),
    suspendedAt: timestamp("suspended_at", { withTimezone: true }),
    suspensionReason: text("suspension_reason"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("procedure_versions_procedure_version_unique").on(
      t.procedureId,
      t.versionNumber,
    ),
    index("procedure_versions_procedure_idx").on(t.procedureId),
    index("procedure_versions_status_idx").on(t.status),
  ],
);

export const procedurePhases = pgTable(
  "procedure_phases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    procedureVersionId: uuid("procedure_version_id")
      .notNull()
      .references(() => procedureVersions.id, { onDelete: "cascade" }),
    phase: procedurePhaseEnum("phase").notNull(),
    position: integer("position").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    objective: text("objective"),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    uniqueIndex("procedure_phases_version_position_unique").on(
      t.procedureVersionId,
      t.position,
    ),
    uniqueIndex("procedure_phases_version_phase_unique").on(t.procedureVersionId, t.phase),
    index("procedure_phases_version_idx").on(t.procedureVersionId),
  ],
);

export const procedureRisks = pgTable(
  "procedure_risks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    procedureVersionId: uuid("procedure_version_id")
      .notNull()
      .references(() => procedureVersions.id, { onDelete: "cascade" }),
    phaseId: uuid("phase_id").references(() => procedurePhases.id, { onDelete: "set null" }),
    equipmentId: uuid("equipment_id").references(() => equipment.id, { onDelete: "set null" }),
    position: integer("position").notNull(),
    hazard: text("hazard").notNull(),
    cause: text("cause"),
    consequence: text("consequence"),
    severity: priorityEnum("severity").notNull().default("medium"),
    probability: riskProbabilityEnum("probability").notNull().default("medium"),
    prevention: text("prevention"),
    compensatingMeasure: text("compensating_measure"),
    residualRisk: text("residual_risk"),
    sourceDocument: text("source_document"),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    uniqueIndex("procedure_risks_version_position_unique").on(t.procedureVersionId, t.position),
    index("procedure_risks_version_idx").on(t.procedureVersionId),
    index("procedure_risks_phase_idx").on(t.phaseId),
  ],
);

export const procedureSafetyMeasures = pgTable(
  "procedure_safety_measures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    procedureVersionId: uuid("procedure_version_id")
      .notNull()
      .references(() => procedureVersions.id, { onDelete: "cascade" }),
    phaseId: uuid("phase_id").references(() => procedurePhases.id, { onDelete: "set null" }),
    linkedRiskId: uuid("linked_risk_id").references(() => procedureRisks.id, {
      onDelete: "set null",
    }),
    position: integer("position").notNull(),
    measureType: safetyMeasureTypeEnum("measure_type").notNull(),
    description: text("description").notNull(),
    requiresAuthorization: boolean("requires_authorization").notNull().default(true),
    verification: text("verification"),
    restoration: text("restoration"),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    uniqueIndex("procedure_safety_measures_version_position_unique").on(
      t.procedureVersionId,
      t.position,
    ),
    index("procedure_safety_measures_version_idx").on(t.procedureVersionId),
    index("procedure_safety_measures_risk_idx").on(t.linkedRiskId),
  ],
);

export const procedureResources = pgTable(
  "procedure_resources",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    procedureVersionId: uuid("procedure_version_id")
      .notNull()
      .references(() => procedureVersions.id, { onDelete: "cascade" }),
    resourceType: procedureResourceTypeEnum("resource_type").notNull(),
    label: text("label").notNull(),
    reference: text("reference"),
    mandatory: boolean("mandatory").notNull().default(true),
    notes: text("notes"),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    index("procedure_resources_version_idx").on(t.procedureVersionId),
    index("procedure_resources_type_idx").on(t.resourceType),
  ],
);

export const procedureSteps = pgTable(
  "procedure_steps",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    procedureVersionId: uuid("procedure_version_id")
      .notNull()
      .references(() => procedureVersions.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    criteria: text("criteria"),
    controlType: text("control_type").notNull().default("visual"),
    isMandatory: boolean("is_mandatory").notNull().default(true),
    requiresMeasurement: boolean("requires_measurement").notNull().default(false),
    measurementUnit: text("measurement_unit"),
    requiresPhoto: boolean("requires_photo").notNull().default(false),
    requiresSignature: boolean("requires_signature").notNull().default(false),
    conditionRule: jsonb("condition_rule").$type<Record<string, unknown> | null>(),
    conditionLabel: text("condition_label"),
    commentTemplates: jsonb("comment_templates").$type<Record<string, string>>(),
    phaseId: uuid("phase_id").references(() => procedurePhases.id, { onDelete: "set null" }),
    stepKind: procedureStepKindEnum("step_kind").notNull().default("control"),
    isHoldPoint: boolean("is_hold_point").notNull().default(false),
    measurementThresholdId: uuid("measurement_threshold_id").references(
      () => measurementThresholds.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    uniqueIndex("procedure_steps_version_position_unique").on(
      t.procedureVersionId,
      t.position,
    ),
    index("procedure_steps_version_idx").on(t.procedureVersionId),
  ],
);

export const procedureDocuments = pgTable(
  "procedure_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    procedureVersionId: uuid("procedure_version_id")
      .notNull()
      .references(() => procedureVersions.id, { onDelete: "cascade" }),
    attachmentId: uuid("attachment_id")
      .notNull()
      .references(() => attachments.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    documentType: text("document_type").notNull(),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    uniqueIndex("procedure_documents_version_attachment_unique").on(
      t.procedureVersionId,
      t.attachmentId,
    ),
    index("procedure_documents_version_idx").on(t.procedureVersionId),
  ],
);

/* -------------------------------------------------------------------------- */
/* Interventions, checklists, mesures                                         */
/* -------------------------------------------------------------------------- */

export const workOrders = pgTable(
  "work_orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    businessUnitId: uuid("business_unit_id").references(() => businessUnits.id, {
      onDelete: "set null",
    }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    siteId: uuid("site_id")
      .notNull()
      .references(() => sites.id, { onDelete: "restrict" }),
    reference: text("reference").notNull(),
    type: workOrderTypeEnum("type").notNull(),
    status: workOrderStatusEnum("status").notNull().default("draft"),
    priority: priorityEnum("priority").notNull().default("medium"),
    title: text("title").notNull(),
    description: text("description"),
    scheduledDate: date("scheduled_date"),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    validatedAt: timestamp("validated_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    responsibleId: text("responsible_id").references(() => users.id, { onDelete: "set null" }),
    procedureVersionId: uuid("procedure_version_id").references(() => procedureVersions.id, {
      onDelete: "set null",
    }),
    version: integer("version").notNull().default(1),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("work_orders_org_reference_unique").on(t.organizationId, t.reference),
    index("work_orders_org_status_idx").on(t.organizationId, t.status),
    index("work_orders_site_idx").on(t.siteId),
    index("work_orders_bu_idx").on(t.businessUnitId),
    index("work_orders_scheduled_idx").on(t.scheduledDate),
    index("work_orders_responsible_idx").on(t.responsibleId),
  ],
);

export const workOrderAssignments = pgTable(
  "work_order_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workOrderId: uuid("work_order_id")
      .notNull()
      .references(() => workOrders.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleOnJob: text("role_on_job").notNull().default("technician"),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
    acknowledgedAt: timestamp("acknowledged_at", { withTimezone: true }),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    uniqueIndex("work_order_assignments_unique").on(t.workOrderId, t.userId),
    index("work_order_assignments_user_idx").on(t.userId),
  ],
);

export const workOrderEquipment = pgTable(
  "work_order_equipment",
  {
    workOrderId: uuid("work_order_id")
      .notNull()
      .references(() => workOrders.id, { onDelete: "cascade" }),
    equipmentId: uuid("equipment_id")
      .notNull()
      .references(() => equipment.id, { onDelete: "restrict" }),
  },
  (t) => [primaryKey({ columns: [t.workOrderId, t.equipmentId] })],
);

export const checklists = pgTable(
  "checklists",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workOrderId: uuid("work_order_id")
      .notNull()
      .references(() => workOrders.id, { onDelete: "cascade" }),
    equipmentId: uuid("equipment_id").references(() => equipment.id, { onDelete: "set null" }),
    procedureVersionId: uuid("procedure_version_id")
      .notNull()
      .references(() => procedureVersions.id, { onDelete: "restrict" }),
    status: text("status").notNull().default("draft"),
    generatedAt: timestamp("generated_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("checklists_work_order_idx").on(t.workOrderId),
    index("checklists_procedure_version_idx").on(t.procedureVersionId),
  ],
);

export const checklistItems = pgTable(
  "checklist_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    checklistId: uuid("checklist_id")
      .notNull()
      .references(() => checklists.id, { onDelete: "cascade" }),
    procedureStepId: uuid("procedure_step_id").references(() => procedureSteps.id, {
      onDelete: "set null",
    }),
    position: integer("position").notNull(),
    label: text("label").notNull(),
    isMandatory: boolean("is_mandatory").notNull().default(true),
    requiresMeasurement: boolean("requires_measurement").notNull().default(false),
    measurementUnit: text("measurement_unit"),
    requiresPhoto: boolean("requires_photo").notNull().default(false),
    requiresSignature: boolean("requires_signature").notNull().default(false),
    conditionRule: jsonb("condition_rule").$type<Record<string, unknown> | null>(),
    conditionLabel: text("condition_label"),
    applicabilityStatus: checklistApplicabilityEnum("applicability_status")
      .notNull()
      .default("applicable"),
    skipReason: text("skip_reason"),
    commentTemplates: jsonb("comment_templates").$type<Record<string, string>>(),
    snapshot: jsonb("snapshot").$type<Record<string, unknown>>().notNull().default({}),
    phaseKey: procedurePhaseEnum("phase_key"),
    phasePosition: integer("phase_position"),
    stepKind: procedureStepKindEnum("step_kind").notNull().default("control"),
    isHoldPoint: boolean("is_hold_point").notNull().default(false),
    measurementThresholdId: uuid("measurement_threshold_id").references(
      () => measurementThresholds.id,
      { onDelete: "set null" },
    ),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    uniqueIndex("checklist_items_checklist_position_unique").on(t.checklistId, t.position),
    index("checklist_items_checklist_idx").on(t.checklistId),
  ],
);

export const checklistResponses = pgTable(
  "checklist_responses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    checklistItemId: uuid("checklist_item_id")
      .notNull()
      .references(() => checklistItems.id, { onDelete: "cascade" }),
    result: checklistResultEnum("result"),
    justification: text("justification"),
    comment: text("comment"),
    respondedBy: text("responded_by").references(() => users.id, { onDelete: "set null" }),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
    clientOperationId: uuid("client_operation_id"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("checklist_responses_item_unique").on(t.checklistItemId),
    check(
      "checklist_responses_justification_check",
      sql`${t.result} IS NULL OR ${t.result} NOT IN ('non_applicable', 'non_teste') OR (${t.justification} IS NOT NULL AND length(btrim(${t.justification})) > 0)`,
    ),
  ],
);

export const checklistResponseAttachments = pgTable(
  "checklist_response_attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    checklistResponseId: uuid("checklist_response_id")
      .notNull()
      .references(() => checklistResponses.id, { onDelete: "cascade" }),
    attachmentId: uuid("attachment_id")
      .notNull()
      .references(() => attachments.id, { onDelete: "cascade" }),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    uniqueIndex("checklist_response_attachments_unique").on(
      t.checklistResponseId,
      t.attachmentId,
    ),
    index("checklist_response_attachments_response_idx").on(t.checklistResponseId),
  ],
);

export const measurementThresholds = pgTable(
  "measurement_thresholds",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    equipmentCategoryId: uuid("equipment_category_id").references(() => equipmentCategories.id, {
      onDelete: "set null",
    }),
    label: text("label").notNull(),
    unit: text("unit").notNull(),
    minValue: numeric("min_value", { precision: 12, scale: 4 }),
    maxValue: numeric("max_value", { precision: 12, scale: 4 }),
    source: text("source"),
    validatedBy: text("validated_by").references(() => users.id, { onDelete: "set null" }),
    validatedAt: timestamp("validated_at", { withTimezone: true }),
    status: text("status").notNull().default("proposed"),
    ...timestamps,
  },
  (t) => [
    index("measurement_thresholds_org_idx").on(t.organizationId),
    check(
      "measurement_thresholds_validation_check",
      sql`${t.status} <> 'validated' OR (${t.validatedBy} IS NOT NULL AND ${t.validatedAt} IS NOT NULL AND ${t.source} IS NOT NULL AND length(btrim(${t.source})) > 0)`,
    ),
  ],
);

export const measurements = pgTable(
  "measurements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    workOrderId: uuid("work_order_id")
      .notNull()
      .references(() => workOrders.id, { onDelete: "cascade" }),
    checklistResponseId: uuid("checklist_response_id").references(() => checklistResponses.id, {
      onDelete: "set null",
    }),
    equipmentId: uuid("equipment_id")
      .notNull()
      .references(() => equipment.id, { onDelete: "restrict" }),
    thresholdId: uuid("threshold_id").references(() => measurementThresholds.id, {
      onDelete: "set null",
    }),
    value: numeric("value", { precision: 12, scale: 4 }),
    unit: text("unit").notNull(),
    instrument: text("instrument"),
    instrumentRef: text("instrument_ref"),
    measuredAt: timestamp("measured_at", { withTimezone: true }).notNull().defaultNow(),
    technicianId: text("technician_id").references(() => users.id, { onDelete: "set null" }),
    result: measurementResultEnum("result").notNull().default("indeterminate"),
    comment: text("comment"),
    attachmentId: uuid("attachment_id").references(() => attachments.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    index("measurements_work_order_idx").on(t.workOrderId),
    index("measurements_equipment_idx").on(t.equipmentId),
  ],
);

/* -------------------------------------------------------------------------- */
/* Qualité, autorisations et points d'arrêt                                   */
/* -------------------------------------------------------------------------- */

export const anomalySeverityRules = pgTable(
  "anomaly_severity_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    equipmentCategoryId: uuid("equipment_category_id").references(() => equipmentCategories.id, {
      onDelete: "cascade",
    }),
    label: text("label").notNull(),
    severity: anomalySeverityEnum("severity").notNull().default("medium"),
    priority: priorityEnum("priority").notNull().default("medium"),
    isActive: boolean("is_active").notNull().default(true),
    ...timestamps,
  },
  (t) => [
    index("anomaly_severity_rules_org_idx").on(t.organizationId),
    index("anomaly_severity_rules_category_idx").on(t.equipmentCategoryId),
  ],
);

export const anomalies = pgTable(
  "anomalies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    workOrderId: uuid("work_order_id").references(() => workOrders.id, { onDelete: "set null" }),
    equipmentId: uuid("equipment_id")
      .notNull()
      .references(() => equipment.id, { onDelete: "restrict" }),
    checklistResponseId: uuid("checklist_response_id").references(() => checklistResponses.id, {
      onDelete: "set null",
    }),
    reference: text("reference").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    severity: anomalySeverityEnum("severity").notNull().default("medium"),
    priority: priorityEnum("priority").notNull().default("medium"),
    status: anomalyStatusEnum("status").notNull().default("open"),
    detectedBy: text("detected_by").references(() => users.id, { onDelete: "set null" }),
    detectedAt: timestamp("detected_at", { withTimezone: true }).notNull().defaultNow(),
    responsibleId: text("responsible_id").references(() => users.id, { onDelete: "set null" }),
    dueDate: date("due_date"),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    resolutionValidatedBy: text("resolution_validated_by").references(() => users.id, {
      onDelete: "set null",
    }),
    resolutionValidatedAt: timestamp("resolution_validated_at", { withTimezone: true }),
    resolutionEvidence: text("resolution_evidence"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("anomalies_org_reference_unique").on(t.organizationId, t.reference),
    uniqueIndex("anomalies_checklist_response_unique").on(t.checklistResponseId),
    index("anomalies_org_status_idx").on(t.organizationId, t.status),
    index("anomalies_equipment_idx").on(t.equipmentId),
    index("anomalies_work_order_idx").on(t.workOrderId),
    index("anomalies_due_date_idx").on(t.dueDate),
    check(
      "anomalies_critical_resolution_check",
      sql`${t.severity} <> 'critical' OR ${t.status} NOT IN ('validated', 'closed') OR (${t.resolutionValidatedBy} IS NOT NULL AND ${t.resolutionEvidence} IS NOT NULL AND length(btrim(${t.resolutionEvidence})) > 0)`,
    ),
  ],
);

export const correctiveActions = pgTable(
  "corrective_actions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    anomalyId: uuid("anomaly_id")
      .notNull()
      .references(() => anomalies.id, { onDelete: "cascade" }),
    description: text("description").notNull(),
    ownerId: text("owner_id").references(() => users.id, { onDelete: "set null" }),
    dueDate: date("due_date"),
    status: correctiveActionStatusEnum("status").notNull().default("planned"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    verifiedBy: text("verified_by").references(() => users.id, { onDelete: "set null" }),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("corrective_actions_anomaly_idx").on(t.anomalyId),
    index("corrective_actions_status_due_idx").on(t.status, t.dueDate),
  ],
);

export const anomalyAttachments = pgTable(
  "anomaly_attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    anomalyId: uuid("anomaly_id")
      .notNull()
      .references(() => anomalies.id, { onDelete: "cascade" }),
    attachmentId: uuid("attachment_id")
      .notNull()
      .references(() => attachments.id, { onDelete: "cascade" }),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    uniqueIndex("anomaly_attachments_unique").on(t.anomalyId, t.attachmentId),
    index("anomaly_attachments_anomaly_idx").on(t.anomalyId),
  ],
);

export const correctiveActionAttachments = pgTable(
  "corrective_action_attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    correctiveActionId: uuid("corrective_action_id")
      .notNull()
      .references(() => correctiveActions.id, { onDelete: "cascade" }),
    attachmentId: uuid("attachment_id")
      .notNull()
      .references(() => attachments.id, { onDelete: "cascade" }),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    uniqueIndex("corrective_action_attachments_unique").on(
      t.correctiveActionId,
      t.attachmentId,
    ),
    index("corrective_action_attachments_action_idx").on(t.correctiveActionId),
  ],
);

export const authorizations = pgTable(
  "authorizations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    workOrderId: uuid("work_order_id")
      .notNull()
      .references(() => workOrders.id, { onDelete: "cascade" }),
    equipmentId: uuid("equipment_id").references(() => equipment.id, { onDelete: "set null" }),
    operationType: text("operation_type").notNull(),
    status: authorizationStatusEnum("status").notNull().default("requested"),
    requestedBy: text("requested_by").references(() => users.id, { onDelete: "set null" }),
    authorizedBy: text("authorized_by").references(() => users.id, { onDelete: "set null" }),
    justification: text("justification").notNull(),
    compensatingMeasures: text("compensating_measures"),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    restorationProof: text("restoration_proof"),
    restoredAt: timestamp("restored_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index("authorizations_work_order_idx").on(t.workOrderId),
    index("authorizations_status_idx").on(t.status),
    check(
      "authorizations_dates_check",
      sql`${t.startsAt} IS NULL OR ${t.endsAt} IS NULL OR ${t.endsAt} >= ${t.startsAt}`,
    ),
    check(
      "authorizations_restoration_check",
      sql`${t.status} <> 'restored' OR (${t.restoredAt} IS NOT NULL AND ${t.restorationProof} IS NOT NULL AND length(btrim(${t.restorationProof})) > 0)`,
    ),
  ],
);

export const stopPoints = pgTable(
  "stop_points",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workOrderId: uuid("work_order_id")
      .notNull()
      .references(() => workOrders.id, { onDelete: "cascade" }),
    authorizationId: uuid("authorization_id").references(() => authorizations.id, {
      onDelete: "set null",
    }),
    checklistItemId: uuid("checklist_item_id").references(() => checklistItems.id, {
      onDelete: "set null",
    }),
    label: text("label").notNull(),
    status: stopPointStatusEnum("status").notNull().default("pending"),
    blocking: boolean("blocking").notNull().default(true),
    releasedBy: text("released_by").references(() => users.id, { onDelete: "set null" }),
    releasedAt: timestamp("released_at", { withTimezone: true }),
    proof: text("proof"),
    ...timestamps,
  },
  (t) => [
    index("stop_points_work_order_idx").on(t.workOrderId),
    index("stop_points_status_idx").on(t.status),
    uniqueIndex("stop_points_work_order_item_unique")
      .on(t.workOrderId, t.checklistItemId)
      .where(sql`${t.checklistItemId} IS NOT NULL`),
    check(
      "stop_points_release_check",
      sql`${t.status} <> 'released' OR (${t.releasedBy} IS NOT NULL AND ${t.releasedAt} IS NOT NULL AND ${t.proof} IS NOT NULL AND length(btrim(${t.proof})) > 0)`,
    ),
  ],
);

/* -------------------------------------------------------------------------- */
/* Validation, signatures et restitution                                      */
/* -------------------------------------------------------------------------- */

export const validations = pgTable(
  "validations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    workOrderId: uuid("work_order_id").references(() => workOrders.id, { onDelete: "cascade" }),
    level: text("level").notNull(),
    label: text("label"),
    position: integer("position").notNull().default(1),
    validationCycle: integer("validation_cycle").notNull().default(1),
    validatorId: text("validator_id").references(() => users.id, { onDelete: "set null" }),
    decision: validationDecisionEnum("decision").notNull().default("pending"),
    comment: text("comment"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    documentType: text("document_type").notNull().default("work_order"),
    documentId: uuid("document_id"),
    documentVersion: integer("document_version"),
    ...timestamps,
  },
  (t) => [
    index("validations_work_order_idx").on(t.workOrderId),
    index("validations_decision_idx").on(t.decision),
    uniqueIndex("validations_work_order_level_cycle_unique").on(
      t.workOrderId,
      t.level,
      t.validationCycle,
    ),
  ],
);

export const validationRules = pgTable(
  "validation_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    level: text("level").notNull(),
    label: text("label").notNull(),
    position: integer("position").notNull(),
    roleCode: text("role_code"),
    criticalOnly: boolean("critical_only").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("validation_rules_org_level_unique").on(t.organizationId, t.level),
    index("validation_rules_org_position_idx").on(t.organizationId, t.position),
  ],
);

export const signatures = pgTable(
  "signatures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    validationId: uuid("validation_id").references(() => validations.id, { onDelete: "cascade" }),
    signerId: text("signer_id").references(() => users.id, { onDelete: "set null" }),
    signerName: text("signer_name").notNull(),
    signerRole: text("signer_role").notNull(),
    signedAt: timestamp("signed_at", { withTimezone: true }).notNull().defaultNow(),
    documentType: text("document_type").notNull(),
    documentId: uuid("document_id"),
    documentVersion: integer("document_version"),
    decision: signatureDecisionEnum("decision").notNull(),
    comment: text("comment"),
    evidenceHash: text("evidence_hash").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    index("signatures_validation_idx").on(t.validationId),
    uniqueIndex("signatures_validation_unique").on(t.validationId),
  ],
);

export const procedureReviews = pgTable(
  "procedure_reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    procedureVersionId: uuid("procedure_version_id")
      .notNull()
      .references(() => procedureVersions.id, { onDelete: "cascade" }),
    level: procedureReviewLevelEnum("level").notNull(),
    reviewCycle: integer("review_cycle").notNull().default(1),
    reviewerId: text("reviewer_id").references(() => users.id, { onDelete: "set null" }),
    decision: procedureReviewDecisionEnum("decision").notNull(),
    comment: text("comment"),
    decidedAt: timestamp("decided_at", { withTimezone: true }).notNull().defaultNow(),
    signatureId: uuid("signature_id").references(() => signatures.id, { onDelete: "set null" }),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    uniqueIndex("procedure_reviews_version_level_cycle_unique").on(
      t.procedureVersionId,
      t.level,
      t.reviewCycle,
    ),
    index("procedure_reviews_version_idx").on(t.procedureVersionId),
    index("procedure_reviews_signature_idx").on(t.signatureId),
  ],
);

export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    workOrderId: uuid("work_order_id")
      .notNull()
      .references(() => workOrders.id, { onDelete: "restrict" }),
    reportNumber: text("report_number").notNull(),
    status: reportStatusEnum("status").notNull().default("draft"),
    currentVersion: integer("current_version").notNull().default(1),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("reports_org_number_unique").on(t.organizationId, t.reportNumber),
    uniqueIndex("reports_org_work_order_unique").on(t.organizationId, t.workOrderId),
    index("reports_work_order_idx").on(t.workOrderId),
  ],
);

export const reportVersions = pgTable(
  "report_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reportId: uuid("report_id")
      .notNull()
      .references(() => reports.id, { onDelete: "cascade" }),
    versionNumber: integer("version_number").notNull(),
    storageKey: text("storage_key").notNull(),
    sha256: text("sha256").notNull(),
    snapshot: jsonb("snapshot").$type<Record<string, unknown>>().notNull(),
    generatedBy: text("generated_by").references(() => users.id, { onDelete: "set null" }),
    generatedAt: timestamp("generated_at", { withTimezone: true }).notNull().defaultNow(),
    isArchived: boolean("is_archived").notNull().default(false),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    uniqueIndex("report_versions_report_version_unique").on(t.reportId, t.versionNumber),
    index("report_versions_report_idx").on(t.reportId),
  ],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    body: text("body"),
    readAt: timestamp("read_at", { withTimezone: true }),
    entityType: text("entity_type"),
    entityId: text("entity_id"),
    createdAt: timestamps.createdAt,
  },
  (t) => [index("notifications_user_read_idx").on(t.userId, t.readAt)],
);

/* -------------------------------------------------------------------------- */
/* Audit et synchronisation                                                   */
/* -------------------------------------------------------------------------- */

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id").references(() => organizations.id, {
      onDelete: "set null",
    }),
    actorId: text("actor_id").references(() => users.id, { onDelete: "set null" }),
    action: auditActionEnum("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    before: jsonb("before").$type<Record<string, unknown> | null>(),
    after: jsonb("after").$type<Record<string, unknown> | null>(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    prevHash: text("prev_hash"),
    hash: text("hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("audit_logs_org_created_idx").on(t.organizationId, t.createdAt),
    index("audit_logs_actor_idx").on(t.actorId),
    index("audit_logs_entity_idx").on(t.entityType, t.entityId),
  ],
);

export const syncOperations = pgTable(
  "sync_operations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    clientOperationId: uuid("client_operation_id").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    operation: text("operation").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
    result: text("result").notNull().default("applied"),
    appliedAt: timestamp("applied_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    uniqueIndex("sync_operations_user_client_unique").on(t.userId, t.clientOperationId),
    index("sync_operations_user_idx").on(t.userId),
  ],
);

/* -------------------------------------------------------------------------- */
/* Demandes de fiche de contrôle manquante                                    */
/* -------------------------------------------------------------------------- */

export const procedureRequestStatusEnum = pgEnum("procedure_request_status", [
  "open",
  "acknowledged",
  "fulfilled",
  "cancelled",
]);

export const procedureRequests = pgTable(
  "procedure_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    workOrderId: uuid("work_order_id")
      .notNull()
      .references(() => workOrders.id, { onDelete: "cascade" }),
    equipmentId: uuid("equipment_id")
      .notNull()
      .references(() => equipment.id, { onDelete: "cascade" }),
    equipmentCategoryId: uuid("equipment_category_id").references(
      () => equipmentCategories.id,
      { onDelete: "set null" },
    ),
    requestedBy: text("requested_by").references(() => users.id, { onDelete: "set null" }),
    message: text("message"),
    status: procedureRequestStatusEnum("status").notNull().default("open"),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("procedure_requests_work_order_equipment_unique").on(
      t.workOrderId,
      t.equipmentId,
    ),
    index("procedure_requests_org_status_idx").on(t.organizationId, t.status),
  ],
);

/* -------------------------------------------------------------------------- */
/* Types utiles                                                               */
/* -------------------------------------------------------------------------- */

export type User = typeof users.$inferSelect;
export type Membership = typeof memberships.$inferSelect;
export type WorkOrder = typeof workOrders.$inferSelect;
export type Equipment = typeof equipment.$inferSelect;
export type Anomaly = typeof anomalies.$inferSelect;
export type Procedure = typeof procedures.$inferSelect;
