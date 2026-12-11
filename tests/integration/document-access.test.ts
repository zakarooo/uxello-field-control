import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "@/db/client";
import {
  anomalies,
  anomalyAttachments,
  attachments,
  businessUnits,
  checklistItems,
  checklistResponseAttachments,
  checklistResponses,
  checklists,
  correctiveActionAttachments,
  correctiveActions,
  customers,
  equipment,
  equipmentCategories,
  equipmentDocuments,
  measurements,
  organizations,
  procedureVersions,
  procedures,
  sites,
  users,
  workOrderAssignments,
  workOrders,
} from "@/db/schema";
import { PERMISSIONS } from "@/lib/permissions";
import type { Actor } from "@/server/auth/actor";
import { getAuthorizedAttachment } from "@/server/services/documents";

let db: Database;
let pool: ReturnType<typeof createDatabase>["pool"];

beforeAll(() => {
  const connectionString = process.env.TEST_DATABASE_URL;
  if (!connectionString) throw new Error("TEST_DATABASE_URL est requis.");
  const instance = createDatabase(connectionString);
  db = instance.db;
  pool = instance.pool;
});

afterAll(async () => {
  await pool.end();
});

function actorFor(
  organizationId: string,
  permissions: string[],
  options?: { userId?: string; siteIds?: string[] },
): Actor {
  const permissionSet = new Set(permissions);
  return {
    userId: options?.userId ?? randomUUID(),
    name: "Acteur documents",
    email: "documents@test.local",
    jobTitle: null,
    organizationId,
    grants: [
      {
        membershipId: randomUUID(),
        organizationId,
        businessUnitId: null,
        roleCodes: ["test"],
        permissions: permissionSet,
      },
    ],
    permissions: permissionSet,
    roleCodes: ["test"],
    siteIds: new Set(options?.siteIds ?? []),
    isAdmin: false,
  };
}

async function createOrganizationFixture(label: string) {
  const organizationId = randomUUID();
  const businessUnitId = randomUUID();
  const customerId = randomUUID();
  const siteId = randomUUID();

  await db.insert(organizations).values({
    id: organizationId,
    name: `Organisation documents ${label}`,
    slug: `documents-${label}-${organizationId}`,
  });
  await db.insert(businessUnits).values({
    id: businessUnitId,
    organizationId,
    name: `Entité ${label}`,
    code: `BU-${label}`,
  });
  await db.insert(customers).values({
    id: customerId,
    organizationId,
    businessUnitId,
    name: `Client ${label}`,
    code: `C-${label}`,
  });
  await db.insert(sites).values({
    id: siteId,
    organizationId,
    businessUnitId,
    customerId,
    name: `Site ${label}`,
    code: `S-${label}`,
  });

  return { organizationId, businessUnitId, customerId, siteId };
}

async function createAttachment(organizationId: string) {
  const id = randomUUID();
  await db.insert(attachments).values({
    id,
    organizationId,
    kind: "document",
    fileName: "preuve.txt",
    storageKey: `${organizationId}/${randomUUID()}.txt`,
    mimeType: "text/plain",
    sizeBytes: 10,
    sha256: "d".repeat(64),
  });
  return id;
}

describe("isolation objet par objet des documents", () => {
  it("refuse un document équipement hors organisation, hors site ou sans permission", async () => {
    const orgA = await createOrganizationFixture("A");
    const orgB = await createOrganizationFixture("B");
    const categoryId = randomUUID();
    const equipmentId = randomUUID();
    const attachmentId = await createAttachment(orgA.organizationId);

    await db.insert(equipmentCategories).values({
      id: categoryId,
      organizationId: orgA.organizationId,
      name: "Catégorie document",
      code: `CAT-${categoryId.slice(0, 6)}`,
      family: "Test",
    });
    await db.insert(equipment).values({
      id: equipmentId,
      organizationId: orgA.organizationId,
      siteId: orgA.siteId,
      categoryId,
      internalRef: `EQ-DOC-${equipmentId.slice(0, 6)}`,
    });
    await db.insert(equipmentDocuments).values({
      equipmentId,
      attachmentId,
      documentType: "plan",
      title: "Document test",
    });

    const allowed = await getAuthorizedAttachment(
      actorFor(orgA.organizationId, [
        PERMISSIONS.EQUIPMENT_READ,
        PERMISSIONS.WORK_ORDER_READ_ALL,
      ]),
      attachmentId,
    );
    expect(allowed.ok).toBe(true);

    const otherOrg = await getAuthorizedAttachment(
      actorFor(orgB.organizationId, [
        PERMISSIONS.EQUIPMENT_READ,
        PERMISSIONS.WORK_ORDER_READ_ALL,
      ]),
      attachmentId,
    );
    expect(otherOrg).toEqual({ ok: false, status: 404 });

    const noEquipmentPermission = await getAuthorizedAttachment(
      actorFor(orgA.organizationId, [PERMISSIONS.WORK_ORDER_READ_ALL]),
      attachmentId,
    );
    expect(noEquipmentPermission).toEqual({ ok: false, status: 404 });

    const otherSite = await getAuthorizedAttachment(
      actorFor(
        orgA.organizationId,
        [PERMISSIONS.EQUIPMENT_READ, PERMISSIONS.WORK_ORDER_READ_SITE],
        { siteIds: [orgB.siteId] },
      ),
      attachmentId,
    );
    expect(otherSite).toEqual({ ok: false, status: 404 });
  });

  it("refuse une pièce jointe de contrôle à un utilisateur non affecté", async () => {
    const org = await createOrganizationFixture("EXEC");
    const categoryId = randomUUID();
    const equipmentId = randomUUID();
    const workOrderId = randomUUID();
    const procedureId = randomUUID();
    const versionId = randomUUID();
    const checklistId = randomUUID();
    const itemId = randomUUID();
    const responseId = randomUUID();
    const attachmentId = await createAttachment(org.organizationId);
    const assignedUserId = randomUUID();
    const otherUserId = randomUUID();

    await db.insert(users).values([
      {
        id: assignedUserId,
        name: "Technicien affecté",
        email: `assigned-${assignedUserId}@test.local`,
      },
      {
        id: otherUserId,
        name: "Technicien non affecté",
        email: `other-${otherUserId}@test.local`,
      },
    ]);
    await db.insert(equipmentCategories).values({
      id: categoryId,
      organizationId: org.organizationId,
      name: "Catégorie exécution",
      code: `CAT-EXEC-${categoryId.slice(0, 6)}`,
      family: "Test",
    });
    await db.insert(equipment).values({
      id: equipmentId,
      organizationId: org.organizationId,
      siteId: org.siteId,
      categoryId,
      internalRef: `EQ-EXEC-${equipmentId.slice(0, 6)}`,
    });
    await db.insert(workOrders).values({
      id: workOrderId,
      organizationId: org.organizationId,
      businessUnitId: org.businessUnitId,
      customerId: org.customerId,
      siteId: org.siteId,
      reference: `WO-DOC-${workOrderId.slice(0, 8)}`,
      type: "preventive",
      status: "in_progress",
      priority: "medium",
      title: "Intervention document",
    });
    await db.insert(workOrderAssignments).values({
      workOrderId,
      userId: assignedUserId,
      roleOnJob: "technician",
    });
    await db.insert(procedures).values({
      id: procedureId,
      organizationId: org.organizationId,
      reference: `PROC-DOC-${procedureId.slice(0, 6)}`,
      title: "Procédure document",
      equipmentCategoryId: categoryId,
      interventionType: "preventive",
    });
    await db.insert(procedureVersions).values({
      id: versionId,
      procedureId,
      versionNumber: 1,
      status: "published",
      publishedAt: new Date(),
    });
    await db.insert(checklists).values({
      id: checklistId,
      workOrderId,
      equipmentId,
      procedureVersionId: versionId,
    });
    await db.insert(checklistItems).values({
      id: itemId,
      checklistId,
      position: 1,
      label: "Contrôle document",
      snapshot: {},
    });
    await db.insert(checklistResponses).values({
      id: responseId,
      checklistItemId: itemId,
      result: "conforme",
      respondedAt: new Date(),
    });
    await db.insert(checklistResponseAttachments).values({
      checklistResponseId: responseId,
      attachmentId,
    });

    const assigned = await getAuthorizedAttachment(
      actorFor(
        org.organizationId,
        [PERMISSIONS.WORK_ORDER_EXECUTE, PERMISSIONS.WORK_ORDER_READ_ASSIGNED],
        { userId: assignedUserId },
      ),
      attachmentId,
    );
    expect(assigned.ok).toBe(true);

    const unassigned = await getAuthorizedAttachment(
      actorFor(
        org.organizationId,
        [PERMISSIONS.WORK_ORDER_EXECUTE, PERMISSIONS.WORK_ORDER_READ_ASSIGNED],
        { userId: otherUserId },
      ),
      attachmentId,
    );
    expect(unassigned).toEqual({ ok: false, status: 404 });
  });

  it("isole les pièces jointes d'anomalie, d'action corrective et de mesure", async () => {
    const org = await createOrganizationFixture("QUAL");
    const categoryId = randomUUID();
    const equipmentId = randomUUID();
    const workOrderId = randomUUID();
    const anomalyId = randomUUID();
    const correctiveActionId = randomUUID();
    const anomalyAttachmentId = await createAttachment(org.organizationId);
    const correctiveAttachmentId = await createAttachment(org.organizationId);
    const measurementAttachmentId = await createAttachment(org.organizationId);
    const assignedUserId = randomUUID();
    const otherUserId = randomUUID();

    await db.insert(users).values([
      {
        id: assignedUserId,
        name: "Agent qualité affecté",
        email: `quality-assigned-${assignedUserId}@test.local`,
      },
      {
        id: otherUserId,
        name: "Agent qualité non affecté",
        email: `quality-other-${otherUserId}@test.local`,
      },
    ]);
    await db.insert(equipmentCategories).values({
      id: categoryId,
      organizationId: org.organizationId,
      name: "Catégorie qualité",
      code: `CAT-QUAL-${categoryId.slice(0, 6)}`,
      family: "Test",
    });
    await db.insert(equipment).values({
      id: equipmentId,
      organizationId: org.organizationId,
      siteId: org.siteId,
      categoryId,
      internalRef: `EQ-QUAL-${equipmentId.slice(0, 6)}`,
    });
    await db.insert(workOrders).values({
      id: workOrderId,
      organizationId: org.organizationId,
      businessUnitId: org.businessUnitId,
      customerId: org.customerId,
      siteId: org.siteId,
      reference: `WO-QUAL-${workOrderId.slice(0, 8)}`,
      type: "corrective",
      status: "in_progress",
      priority: "high",
      title: "Intervention qualité",
    });
    await db.insert(workOrderAssignments).values({
      workOrderId,
      userId: assignedUserId,
      roleOnJob: "technician",
    });
    await db.insert(anomalies).values({
      id: anomalyId,
      organizationId: org.organizationId,
      workOrderId,
      equipmentId,
      reference: `ANO-QUAL-${anomalyId.slice(0, 6)}`,
      title: "Anomalie document",
      severity: "high",
      priority: "high",
    });
    await db.insert(anomalyAttachments).values({
      anomalyId,
      attachmentId: anomalyAttachmentId,
    });
    await db.insert(correctiveActions).values({
      id: correctiveActionId,
      anomalyId,
      description: "Action document",
    });
    await db.insert(correctiveActionAttachments).values({
      correctiveActionId,
      attachmentId: correctiveAttachmentId,
    });
    await db.insert(measurements).values({
      organizationId: org.organizationId,
      workOrderId,
      equipmentId,
      unit: "bar",
      attachmentId: measurementAttachmentId,
    });

    const assigned = actorFor(
      org.organizationId,
      [
        PERMISSIONS.ANOMALY_READ,
        PERMISSIONS.WORK_ORDER_EXECUTE,
        PERMISSIONS.WORK_ORDER_READ_ASSIGNED,
      ],
      { userId: assignedUserId },
    );
    expect((await getAuthorizedAttachment(assigned, anomalyAttachmentId)).ok).toBe(true);
    expect((await getAuthorizedAttachment(assigned, correctiveAttachmentId)).ok).toBe(true);
    expect((await getAuthorizedAttachment(assigned, measurementAttachmentId)).ok).toBe(true);

    const unassigned = actorFor(
      org.organizationId,
      [
        PERMISSIONS.ANOMALY_READ,
        PERMISSIONS.WORK_ORDER_EXECUTE,
        PERMISSIONS.WORK_ORDER_READ_ASSIGNED,
      ],
      { userId: otherUserId },
    );
    expect(await getAuthorizedAttachment(unassigned, anomalyAttachmentId)).toEqual({
      ok: false,
      status: 404,
    });
    expect(await getAuthorizedAttachment(unassigned, correctiveAttachmentId)).toEqual({
      ok: false,
      status: 404,
    });
    expect(await getAuthorizedAttachment(unassigned, measurementAttachmentId)).toEqual({
      ok: false,
      status: 404,
    });

    const noAnomalyPermission = actorFor(
      org.organizationId,
      [PERMISSIONS.WORK_ORDER_EXECUTE, PERMISSIONS.WORK_ORDER_READ_ASSIGNED],
      { userId: assignedUserId },
    );
    expect(await getAuthorizedAttachment(noAnomalyPermission, anomalyAttachmentId)).toEqual({
      ok: false,
      status: 404,
    });
    expect(await getAuthorizedAttachment(noAnomalyPermission, correctiveAttachmentId)).toEqual({
      ok: false,
      status: 404,
    });
    expect((await getAuthorizedAttachment(noAnomalyPermission, measurementAttachmentId)).ok).toBe(
      true,
    );
  });
});
