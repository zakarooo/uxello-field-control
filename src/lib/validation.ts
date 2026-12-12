import { z } from "zod";

const uuid = z.string().uuid("Identifiant invalide");
const optionalText = z
  .string()
  .trim()
  .max(1000)
  .optional()
  .transform((value) => (value ? value : null));
const code = z
  .string()
  .trim()
  .min(2)
  .max(30)
  .transform((value) => value.toUpperCase())
  .refine((value) => /^[A-Z0-9-]+$/.test(value), "Code invalide (A-Z, 0-9 et tirets)");

export const customerFormSchema = z.object({
  name: z.string().trim().min(2, "Nom trop court").max(160),
  code,
  businessUnitId: uuid.optional().or(z.literal("")).transform((value) => value || null),
  contactEmail: z.string().trim().email("E-mail invalide").optional().or(z.literal("")).transform((value) => value || null),
  contactPhone: optionalText,
  address: optionalText,
});

export const siteFormSchema = z.object({
  customerId: uuid,
  businessUnitId: uuid.optional().or(z.literal("")).transform((value) => value || null),
  name: z.string().trim().min(2, "Nom trop court").max(160),
  code,
  address: optionalText,
  postalCode: optionalText,
  city: optionalText,
  accessNotes: optionalText,
});

export const buildingFormSchema = z.object({
  siteId: uuid,
  name: z.string().trim().min(2, "Nom trop court").max(160),
  code,
  levels: z.coerce.number().int().min(0).max(200).optional(),
});

export const zoneFormSchema = z.object({
  buildingId: uuid,
  name: z.string().trim().min(2, "Nom trop court").max(160),
  code,
  zoneType: optionalText,
});

export const contactFormSchema = z.object({
  customerId: uuid,
  siteId: uuid.optional().or(z.literal("")).transform((value) => value || null),
  firstName: z.string().trim().min(1, "Prénom requis").max(80),
  lastName: z.string().trim().min(1, "Nom requis").max(80),
  role: optionalText,
  email: z.string().trim().email("E-mail invalide").optional().or(z.literal("")).transform((value) => value || null),
  phone: optionalText,
});

export const equipmentFormSchema = z.object({
  siteId: uuid,
  buildingId: uuid.optional().or(z.literal("")).transform((value) => value || null),
  zoneId: uuid.optional().or(z.literal("")).transform((value) => value || null),
  categoryId: uuid,
  internalRef: code,
  serialNumber: optionalText,
  brand: optionalText,
  model: optionalText,
  locationNote: optionalText,
  installedAt: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide")
    .optional()
    .or(z.literal(""))
    .transform((value) => value || null),
  status: z.enum(["in_service", "degraded", "out_of_service", "decommissioned"]),
});

export const equipmentDocumentFormSchema = z.object({
  title: z.string().trim().min(2, "Titre trop court").max(160),
  documentType: z.string().trim().min(2).max(60),
});

export const equipmentCategoryFormSchema = z.object({
  code,
  name: z.string().trim().min(2, "Nom trop court").max(120),
  family: z.string().trim().min(2, "Famille requise").max(120),
  description: optionalText,
});

export const procedureFormSchema = z.object({
  reference: code,
  title: z.string().trim().min(2, "Titre trop court").max(200),
  technicalDomainId: uuid.optional().or(z.literal("")).transform((value) => value || null),
  equipmentCategoryId: uuid.optional().or(z.literal("")).transform((value) => value || null),
  interventionType: z.enum([
    "preventive",
    "corrective",
    "troubleshooting",
    "works",
    "periodic_inspection",
    "commissioning",
  ]),
});

export const procedureVersionFormSchema = z.object({
  summary: optionalText,
  applicationDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide")
    .optional()
    .or(z.literal(""))
    .transform((value) => value || null),
});

const checkbox = z.preprocess(
  (value) => value === "on" || value === "true" || value === true,
  z.boolean(),
);

export const procedureStepFormSchema = z.object({
  title: z.string().trim().min(2, "Titre trop court").max(200),
  description: optionalText,
  criteria: optionalText,
  controlType: z.enum(["visual", "measurement", "functional", "documentary"]),
  phaseId: uuid.optional().or(z.literal("")).transform((value) => value || null),
  stepKind: z.enum(["action", "control", "hold_point", "verification", "restoration"]).default("control"),
  isHoldPoint: checkbox,
  isMandatory: checkbox,
  requiresMeasurement: checkbox,
  measurementUnit: optionalText,
  requiresPhoto: checkbox,
  requiresSignature: checkbox,
  conditionType: z.enum(["always", "previous_result", "equipment_status"]).optional().default("always"),
  conditionStepPosition: z.string().trim().optional(),
  conditionResult: z.enum(["conforme", "non_conforme", "non_applicable", "non_teste"]).optional(),
  conditionEquipmentStatus: z
    .enum(["in_service", "degraded", "out_of_service", "decommissioned"])
    .optional(),
  conditionLabel: optionalText,
  commentConforme: optionalText,
  commentNonConforme: optionalText,
  commentNonApplicable: optionalText,
  commentNonTeste: optionalText,
});

export const procedureModeContentSchema = z.object({
  objective: optionalText,
  scope: optionalText,
  installationType: optionalText,
  prerequisites: optionalText,
  safetyConditions: optionalText,
  returnToServiceConditions: optionalText,
  anomalyManagement: optionalText,
  changeReason: optionalText,
});

export const procedurePhaseFormSchema = z.object({
  phase: z.enum(["preparation", "safety", "execution", "control", "return_to_service"]),
  position: z.coerce.number().int().min(1).max(20).optional(),
  title: z.string().trim().min(2, "Titre trop court").max(200),
  description: optionalText,
  objective: optionalText,
});

export const procedureRiskFormSchema = z.object({
  phaseId: uuid.optional().or(z.literal("")).transform((value) => value || null),
  equipmentId: uuid.optional().or(z.literal("")).transform((value) => value || null),
  position: z.coerce.number().int().min(1).max(100).optional(),
  hazard: z.string().trim().min(2, "Danger trop court").max(500),
  cause: optionalText,
  consequence: optionalText,
  severity: z.enum(["low", "medium", "high", "critical"]),
  probability: z.enum(["low", "medium", "high"]),
  prevention: optionalText,
  compensatingMeasure: optionalText,
  residualRisk: optionalText,
  sourceDocument: optionalText,
});

export const procedureSafetyMeasureFormSchema = z.object({
  phaseId: uuid.optional().or(z.literal("")).transform((value) => value || null),
  linkedRiskId: uuid.optional().or(z.literal("")).transform((value) => value || null),
  position: z.coerce.number().int().min(1).max(100).optional(),
  measureType: z.enum([
    "consignation",
    "neutralisation",
    "balisage",
    "compensation",
    "verification",
    "coordination",
  ]),
  description: z.string().trim().min(2, "Description trop courte").max(1000),
  requiresAuthorization: checkbox,
  verification: optionalText,
  restoration: optionalText,
});

export const procedureResourceFormSchema = z.object({
  resourceType: z.enum(["tool", "ppe", "skill", "habilitation", "document"]),
  label: z.string().trim().min(2, "Libellé trop court").max(200),
  reference: optionalText,
  mandatory: checkbox,
  notes: optionalText,
});

export const procedureReviewDecisionSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  comment: optionalText,
});

export const procedureSuspensionSchema = z.object({
  reason: z.string().trim().min(5, "Motif trop court").max(1000),
});

export const workOrderFormSchema = z.object({
  siteId: uuid,
  type: z.enum([
    "preventive",
    "corrective",
    "troubleshooting",
    "works",
    "periodic_inspection",
    "commissioning",
  ]),
  priority: z.enum(["low", "medium", "high", "critical"]),
  title: z.string().trim().min(2, "Titre trop court").max(200),
  description: optionalText,
  scheduledDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide")
    .optional()
    .or(z.literal(""))
    .transform((value) => value || null),
  responsibleId: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .transform((value) => value || null),
});

export const checklistResponseFormSchema = z
  .object({
    result: z.enum(["conforme", "non_conforme", "non_applicable", "non_teste"]),
    justification: optionalText,
    comment: optionalText,
  })
  .refine(
    (data) =>
      !["non_applicable", "non_teste"].includes(data.result) ||
      Boolean(data.justification && data.justification.trim().length > 0),
    { message: "Une justification est requise pour Non applicable ou Non testé.", path: ["justification"] },
  );

export const measurementFormSchema = z.object({
  value: z.coerce.number({ message: "Valeur numérique requise" }),
  unit: z.string().trim().min(1, "Unité requise").max(20),
  instrument: optionalText,
  instrumentRef: optionalText,
  comment: optionalText,
});

export const anomalyFormSchema = z.object({
  workOrderId: uuid.optional().or(z.literal("")).transform((value) => value || null),
  equipmentId: uuid,
  checklistResponseId: uuid.optional().or(z.literal("")).transform((value) => value || null),
  title: z.string().trim().min(2, "Titre trop court").max(200),
  description: optionalText,
  severity: z.enum(["low", "medium", "high", "critical"]),
  priority: z.enum(["low", "medium", "high", "critical"]),
  responsibleId: uuid.optional().or(z.literal("")).transform((value) => value || null),
  dueDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide")
    .optional()
    .or(z.literal(""))
    .transform((value) => value || null),
});

export const correctiveActionFormSchema = z.object({
  description: z.string().trim().min(2, "Description trop courte").max(500),
  ownerId: uuid.optional().or(z.literal("")).transform((value) => value || null),
  dueDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide")
    .optional()
    .or(z.literal(""))
    .transform((value) => value || null),
});

export const anomalyResolutionFormSchema = z.object({
  resolutionEvidence: z.string().trim().min(5, "Preuve de résolution requise").max(2000),
});

export const authorizationFormSchema = z.object({
  operationType: z.enum([
    "neutralisation",
    "inhibition",
    "mise_hors_service",
    "intervention_critique",
    "essai_securite",
    "remise_en_service",
  ]),
  equipmentId: uuid.optional().or(z.literal("")).transform((value) => value || null),
  justification: z.string().trim().min(5, "Justification trop courte").max(2000),
  compensatingMeasures: z.string().trim().min(5, "Mesures compensatoires requises").max(2000),
  startsAt: z.string().trim().min(1, "Date de début requise"),
  endsAt: z.string().trim().min(1, "Date de fin requise"),
});

export const stopPointFormSchema = z.object({
  label: z.string().trim().min(2, "Libellé trop court").max(200),
  authorizationId: uuid.optional().or(z.literal("")).transform((value) => value || null),
});

export const anomalySeverityRuleFormSchema = z.object({
  label: z.string().trim().min(2, "Libellé requis").max(120),
  equipmentCategoryId: uuid.optional().or(z.literal("")).transform((value) => value || null),
  severity: z.enum(["low", "medium", "high", "critical"]),
  priority: z.enum(["low", "medium", "high", "critical"]),
  isActive: checkbox,
});

const managedPassword = z
  .string()
  .min(10, "Mot de passe : 10 caractères minimum")
  .max(128, "Mot de passe trop long");

export const userCreateFormSchema = z.object({
  name: z.string().trim().min(2, "Nom trop court").max(120),
  email: z.string().trim().toLowerCase().email("E-mail invalide").max(190),
  jobTitle: optionalText,
  businessUnitId: uuid.optional().or(z.literal("")).transform((value) => value || null),
  password: managedPassword,
  status: z.enum(["active", "suspended"]).default("active"),
});

export const userUpdateFormSchema = z.object({
  userId: z.string().trim().min(1, "Utilisateur invalide").max(64),
  name: z.string().trim().min(2, "Nom trop court").max(120),
  jobTitle: optionalText,
  businessUnitId: uuid.optional().or(z.literal("")).transform((value) => value || null),
  status: z.enum(["active", "suspended"]),
});

export const userPasswordResetFormSchema = z.object({
  userId: z.string().trim().min(1, "Utilisateur invalide").max(64),
  password: managedPassword,
});

export const allowedMimeTypes = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "text/plain",
] as const;

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

export function formObject(formData: FormData): Record<string, string> {
  return Object.fromEntries(
    [...formData.entries()]
      .filter(([, value]) => typeof value === "string")
      .map(([key, value]) => [key, value as string]),
  );
}
