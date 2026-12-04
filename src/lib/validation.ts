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
  isMandatory: checkbox,
  requiresMeasurement: checkbox,
  measurementUnit: optionalText,
  requiresPhoto: checkbox,
  requiresSignature: checkbox,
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
