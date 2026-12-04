import { describe, expect, it } from "vitest";
import {
  anomalyFormSchema,
  authorizationFormSchema,
  customerFormSchema,
  equipmentDocumentFormSchema,
  equipmentFormSchema,
  procedureFormSchema,
  procedureStepFormSchema,
  siteFormSchema,
  stopPointFormSchema,
} from "@/lib/validation";

const siteId = "00000000-0000-4000-8000-000000000020";
const categoryId = "00000000-0000-4000-8000-000000000051";

describe("validation des formulaires patrimoine", () => {
  it("normalise le code client et accepte une fiche valide", () => {
    const parsed = customerFormSchema.parse({
      name: "Client fictif",
      code: "cli-test",
      businessUnitId: "",
      contactEmail: "",
      contactPhone: "",
      address: "",
    });
    expect(parsed.code).toBe("CLI-TEST");
    expect(parsed.businessUnitId).toBeNull();
    expect(parsed.contactEmail).toBeNull();
  });

  it("refuse un code contenant des caractères interdits", () => {
    const result = customerFormSchema.safeParse({
      name: "Client fictif",
      code: "CLI TEST!",
    });
    expect(result.success).toBe(false);
  });

  it("valide un site avec un client UUID", () => {
    const result = siteFormSchema.safeParse({
      customerId: "00000000-0000-4000-8000-000000000010",
      businessUnitId: "",
      name: "Site test",
      code: "SITE-TEST",
      address: "",
      postalCode: "",
      city: "",
      accessNotes: "",
    });
    expect(result.success).toBe(true);
  });

  it("normalise la référence équipement et refuse une date invalide", () => {
    const valid = equipmentFormSchema.parse({
      siteId,
      buildingId: "",
      zoneId: "",
      categoryId,
      internalRef: "spr-test-001",
      serialNumber: "",
      brand: "",
      model: "",
      locationNote: "",
      installedAt: "",
      status: "in_service",
    });
    expect(valid.internalRef).toBe("SPR-TEST-001");
    expect(valid.installedAt).toBeNull();

    const invalidDate = equipmentFormSchema.safeParse({
      ...valid,
      installedAt: "2026-13-45",
    });
    expect(invalidDate.success).toBe(false);
  });

  it("valide les métadonnées d'un document", () => {
    expect(
      equipmentDocumentFormSchema.safeParse({ title: "Plan", documentType: "plan" }).success,
    ).toBe(true);
    expect(
      equipmentDocumentFormSchema.safeParse({ title: "", documentType: "plan" }).success,
    ).toBe(false);
  });

  it("normalise une procédure et ses étapes", () => {
    const procedure = procedureFormSchema.parse({
      reference: "proc-test-001",
      title: "Procédure test",
      equipmentCategoryId: "",
      interventionType: "preventive",
    });
    expect(procedure.reference).toBe("PROC-TEST-001");
    expect(procedure.equipmentCategoryId).toBeNull();

    const step = procedureStepFormSchema.parse({
      title: "Contrôle visuel",
      description: "",
      criteria: "Aucun défaut.",
      controlType: "visual",
      isMandatory: "on",
      requiresMeasurement: "false",
      requiresPhoto: undefined,
      requiresSignature: "true",
    });
    expect(step.isMandatory).toBe(true);
    expect(step.requiresMeasurement).toBe(false);
    expect(step.requiresPhoto).toBe(false);
    expect(step.requiresSignature).toBe(true);
  });

  it("valide une anomalie, une autorisation et un point d'arrêt", () => {
    expect(
      anomalyFormSchema.safeParse({
        workOrderId: "",
        equipmentId: "00000000-0000-4000-8000-000000000060",
        checklistResponseId: "",
        title: "Anomalie test",
        description: "",
        severity: "critical",
        priority: "high",
        responsibleId: "",
        dueDate: "",
      }).success,
    ).toBe(true);

    expect(
      authorizationFormSchema.safeParse({
        operationType: "neutralisation",
        equipmentId: "",
        justification: "Diagnostic nécessaire.",
        compensatingMeasures: "Ronde de surveillance.",
        startsAt: "2026-12-04T08:00",
        endsAt: "2026-12-04T18:00",
      }).success,
    ).toBe(true);

    expect(
      stopPointFormSchema.safeParse({ label: "Remise en service", authorizationId: "" }).success,
    ).toBe(true);
  });
});
