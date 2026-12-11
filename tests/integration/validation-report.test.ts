import { createHash, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "@/db/client";
import {
  businessUnits,
  customers,
  organizations,
  reportVersions,
  reports,
  sites,
  users,
  validationRules,
  validations,
  workOrders,
} from "@/db/schema";
import { PERMISSIONS } from "@/lib/permissions";
import type { Actor } from "@/server/auth/actor";
import {
  ensureValidationCycle,
  getWorkOrderValidationState,
} from "@/server/services/validation";
import { generateWorkOrderReport, getReportDownload } from "@/server/services/reports";
import { deleteDocument, readDocument } from "@/server/storage/local";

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

function makeActor(organizationId: string, userId: string): Actor {
  const permissions = new Set<string>([
    PERMISSIONS.WORK_ORDER_MANAGE,
    PERMISSIONS.WORK_ORDER_EXECUTE,
    PERMISSIONS.WORK_ORDER_READ_ALL,
    PERMISSIONS.VALIDATION_PERFORM,
    PERMISSIONS.REPORT_GENERATE,
    PERMISSIONS.REPORT_READ,
  ]);
  return {
    userId,
    name: "Acteur validation",
    email: "validation@test.local",
    jobTitle: "Responsable qualité",
    organizationId,
    grants: [
      {
        membershipId: randomUUID(),
        organizationId,
        businessUnitId: null,
        roleCodes: ["test"],
        permissions,
      },
    ],
    permissions,
    roleCodes: ["test"],
    siteIds: new Set(),
    isAdmin: false,
  };
}

function makeRestrictedReportActor(organizationId: string, userId: string): Actor {
  const permissions = new Set<string>([PERMISSIONS.REPORT_READ]);
  return {
    userId,
    name: "Lecteur rapport restreint",
    email: "restricted-report@test.local",
    jobTitle: null,
    organizationId,
    grants: [
      {
        membershipId: randomUUID(),
        organizationId,
        businessUnitId: null,
        roleCodes: ["test"],
        permissions,
      },
    ],
    permissions,
    roleCodes: ["test"],
    siteIds: new Set(),
    isAdmin: false,
  };
}

async function createFixture(
  priority: "medium" | "critical",
  status: "pending_validation" | "validated",
) {
  const organizationId = randomUUID();
  const businessUnitId = randomUUID();
  const customerId = randomUUID();
  const siteId = randomUUID();
  const workOrderId = randomUUID();
  const userId = randomUUID();

  await db.insert(organizations).values({
    id: organizationId,
    name: "Organisation validation",
    slug: `validation-${organizationId}`,
  });
  await db.insert(users).values({
    id: userId,
    name: "Acteur validation",
    email: `validation-${userId}@test.local`,
  });
  await db.insert(businessUnits).values({
    id: businessUnitId,
    organizationId,
    name: "Entité validation",
    code: "BU-VAL",
  });
  await db.insert(customers).values({
    id: customerId,
    organizationId,
    businessUnitId,
    name: "Client validation",
    code: "C-VAL",
  });
  await db.insert(sites).values({
    id: siteId,
    organizationId,
    businessUnitId,
    customerId,
    name: "Site validation",
    code: "S-VAL",
  });
  await db.insert(workOrders).values({
    id: workOrderId,
    organizationId,
    businessUnitId,
    customerId,
    siteId,
    reference: `WO-VAL-${workOrderId.slice(0, 8)}`,
    type: "preventive",
    status,
    priority,
    title: "Intervention de validation",
    completedAt: status === "validated" ? new Date() : null,
  });
  await db.insert(validationRules).values([
    {
      organizationId,
      level: "manager",
      label: "Validation responsable d'affaires",
      position: 1,
      criticalOnly: false,
      isActive: true,
    },
    {
      organizationId,
      level: "verification",
      label: "Vérification qualité finale",
      position: 2,
      criticalOnly: true,
      isActive: true,
    },
  ]);

  return { organizationId, workOrderId, siteId, userId };
}

describe("validation multi-niveaux et rapports", () => {
  it("initialise un seul niveau pour une intervention non critique", async () => {
    const fixture = await createFixture("medium", "pending_validation");
    const first = await ensureValidationCycle(
      fixture.organizationId,
      fixture.workOrderId,
      "medium",
    );
    expect(first).toEqual({ cycle: 1, created: 1 });

    const second = await ensureValidationCycle(
      fixture.organizationId,
      fixture.workOrderId,
      "medium",
    );
    expect(second).toEqual({ cycle: 1, created: 0 });

    const state = await getWorkOrderValidationState(
      makeActor(fixture.organizationId, fixture.userId),
      fixture.workOrderId,
    );
    expect(state?.applicableRules).toHaveLength(1);
    expect(state?.progress.nextLevel).toBe("manager");
  });

  it("initialise deux niveaux ordonnés pour une intervention critique", async () => {
    const fixture = await createFixture("critical", "pending_validation");
    const result = await ensureValidationCycle(
      fixture.organizationId,
      fixture.workOrderId,
      "critical",
    );
    expect(result).toEqual({ cycle: 1, created: 2 });

    const rows = await db
      .select({ level: validations.level, position: validations.position })
      .from(validations)
      .where(eq(validations.workOrderId, fixture.workOrderId))
      .orderBy(validations.position);
    expect(rows.map((row) => row.level)).toEqual(["manager", "verification"]);

    const state = await getWorkOrderValidationState(
      makeActor(fixture.organizationId, fixture.userId),
      fixture.workOrderId,
    );
    expect(state?.progress.totalRequired).toBe(2);
    expect(state?.progress.nextLevel).toBe("manager");
  });

  it("génère un PDF archivé, empreinté et immuable", async () => {
    const fixture = await createFixture("medium", "validated");
    const actor = makeActor(fixture.organizationId, fixture.userId);

    const result = await generateWorkOrderReport(actor, fixture.workOrderId);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.reportNumber).toMatch(/^RPT-\d{4}-\d{4}$/);

    const versionRows = await db
      .select({
        id: reportVersions.id,
        storageKey: reportVersions.storageKey,
        sha256: reportVersions.sha256,
        isArchived: reportVersions.isArchived,
      })
      .from(reportVersions)
      .innerJoin(reports, eq(reportVersions.reportId, reports.id))
      .where(eq(reports.workOrderId, fixture.workOrderId));
    expect(versionRows).toHaveLength(1);
    expect(versionRows[0].isArchived).toBe(true);

    const buffer = await readDocument(versionRows[0].storageKey);
    expect(buffer.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(createHash("sha256").update(buffer).digest("hex")).toBe(versionRows[0].sha256);

    let immutable = false;
    try {
      await db
        .update(reportVersions)
        .set({ sha256: "modification interdite" })
        .where(eq(reportVersions.id, versionRows[0].id));
    } catch {
      immutable = true;
    }
    expect(immutable).toBe(true);

    await deleteDocument(versionRows[0].storageKey);
  });

  it("limite le téléchargement du rapport au périmètre d'intervention", async () => {
    const fixture = await createFixture("medium", "validated");
    const actor = makeActor(fixture.organizationId, fixture.userId);
    const generated = await generateWorkOrderReport(actor, fixture.workOrderId);
    expect(generated.ok).toBe(true);
    if (!generated.ok) return;

    const allowed = await getReportDownload(actor, generated.versionId);
    expect(allowed).not.toBeNull();

    const restricted = await getReportDownload(
      makeRestrictedReportActor(fixture.organizationId, randomUUID()),
      generated.versionId,
    );
    expect(restricted).toBeNull();

    if (allowed) await deleteDocument(allowed.storageKey);
  });

  it("conserve le numéro de rapport et crée une deuxième version", async () => {
    const fixture = await createFixture("medium", "validated");
    const actor = makeActor(fixture.organizationId, fixture.userId);

    const first = await generateWorkOrderReport(actor, fixture.workOrderId);
    const second = await generateWorkOrderReport(actor, fixture.workOrderId);
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(second.reportNumber).toBe(first.reportNumber);

    const reportRows = await db
      .select({ currentVersion: reports.currentVersion, reportNumber: reports.reportNumber })
      .from(reports)
      .where(eq(reports.workOrderId, fixture.workOrderId));
    expect(reportRows).toHaveLength(1);
    expect(reportRows[0].currentVersion).toBe(2);
    expect(reportRows[0].reportNumber).toBe(first.reportNumber);

    const versions = await db
      .select({ storageKey: reportVersions.storageKey })
      .from(reportVersions)
      .innerJoin(reports, eq(reportVersions.reportId, reports.id))
      .where(eq(reports.workOrderId, fixture.workOrderId));
    expect(versions).toHaveLength(2);
    await Promise.all(versions.map((version) => deleteDocument(version.storageKey)));
  });

  it("refuse la génération d'un rapport avant validation", async () => {
    const fixture = await createFixture("medium", "pending_validation");
    const result = await generateWorkOrderReport(
      makeActor(fixture.organizationId, fixture.userId),
      fixture.workOrderId,
    );
    expect(result.ok).toBe(false);
  });
});
