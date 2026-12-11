import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "@/db/client";
import {
  memberships,
  membershipRoles,
  notifications,
  organizations,
  permissions,
  procedureVersions,
  procedures,
  rolePermissions,
  roles,
  users,
} from "@/db/schema";
import { PERMISSIONS } from "@/lib/permissions";
import type { Actor } from "@/server/auth/actor";
import {
  findUsersWithPermission,
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/server/services/notifications";
import {
  decideTechnicalReview,
  submitProcedureForTechnicalReview,
} from "@/server/services/procedure-workflow";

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

function actorFor(userId: string, organizationId: string, permissionsList: string[]): Actor {
  const set = new Set(permissionsList);
  return {
    userId,
    name: `Utilisateur ${userId.slice(0, 6)}`,
    email: `${userId}@test.local`,
    jobTitle: null,
    organizationId,
    grants: [
      {
        membershipId: randomUUID(),
        organizationId,
        businessUnitId: null,
        roleCodes: ["test"],
        permissions: set,
      },
    ],
    permissions: set,
    roleCodes: ["test"],
    siteIds: new Set(),
    isAdmin: false,
  };
}

async function createPermission(code: string) {
  await db
    .insert(permissions)
    .values({
      code,
      resource: code.split(":")[0],
      action: code.split(":")[1],
      description: `Test ${code}`,
    })
    .onConflictDoNothing();
  const [permission] = await db
    .select({ id: permissions.id })
    .from(permissions)
    .where(eq(permissions.code, code));
  if (!permission) throw new Error(`Permission ${code} introuvable.`);
  return permission.id;
}

describe("notifications des modes opératoires", () => {
  it("notifie les validateurs et permet le suivi de lecture", async () => {
    const organizationId = randomUUID();
    const suffix = organizationId.slice(0, 8);
    const authorId = randomUUID();
    const technicalId = randomUUID();
    const qseId = randomUUID();

    await db.insert(organizations).values({
      id: organizationId,
      name: "Organisation notifications",
      slug: `notif-${organizationId}`,
    });
    await db.insert(users).values([
      { id: authorId, name: "Auteur notifications", email: `author-${suffix}@test.local` },
      {
        id: technicalId,
        name: "Validateur technique notifications",
        email: `technical-${suffix}@test.local`,
      },
      { id: qseId, name: "Validateur QSE notifications", email: `qse-${suffix}@test.local` },
    ]);

    const technicalPermissionId = await createPermission(PERMISSIONS.PROCEDURE_REVIEW_TECHNICAL);
    const qsePermissionId = await createPermission(PERMISSIONS.PROCEDURE_REVIEW_QSE);

    const technicalRoleId = randomUUID();
    const qseRoleId = randomUUID();
    await db.insert(roles).values([
      {
        id: technicalRoleId,
        code: `tech-${suffix}`,
        name: "Validateur technique test",
        level: 50,
        isSystem: false,
      },
      {
        id: qseRoleId,
        code: `qse-${suffix}`,
        name: "Validateur QSE test",
        level: 60,
        isSystem: false,
      },
    ]);
    await db.insert(rolePermissions).values([
      { roleId: technicalRoleId, permissionId: technicalPermissionId },
      { roleId: qseRoleId, permissionId: qsePermissionId },
    ]);

    const technicalMembershipId = randomUUID();
    const qseMembershipId = randomUUID();
    await db.insert(memberships).values([
      { id: technicalMembershipId, userId: technicalId, organizationId },
      { id: qseMembershipId, userId: qseId, organizationId },
    ]);
    await db.insert(membershipRoles).values([
      { membershipId: technicalMembershipId, roleId: technicalRoleId },
      { membershipId: qseMembershipId, roleId: qseRoleId },
    ]);

    expect(
      await findUsersWithPermission(organizationId, PERMISSIONS.PROCEDURE_REVIEW_TECHNICAL),
    ).toContain(technicalId);
    expect(await findUsersWithPermission(organizationId, PERMISSIONS.PROCEDURE_REVIEW_QSE)).toContain(
      qseId,
    );

    const procedureId = randomUUID();
    const versionId = randomUUID();
    await db.insert(procedures).values({
      id: procedureId,
      organizationId,
      reference: `PROC-NOTIF-${suffix}`,
      title: "Mode opératoire notifications",
      interventionType: "preventive",
      status: "draft",
      createdBy: authorId,
    });
    await db.insert(procedureVersions).values({
      id: versionId,
      procedureId,
      versionNumber: 1,
      status: "draft",
      authorId,
    });

    const author = actorFor(authorId, organizationId, [PERMISSIONS.PROCEDURE_AUTHOR]);
    const technical = actorFor(technicalId, organizationId, [
      PERMISSIONS.PROCEDURE_REVIEW_TECHNICAL,
    ]);
    const qse = actorFor(qseId, organizationId, [PERMISSIONS.PROCEDURE_REVIEW_QSE]);

    await submitProcedureForTechnicalReview(author, versionId);
    const technicalNotifications = await getNotifications(technical);
    expect(technicalNotifications).toHaveLength(1);
    expect(technicalNotifications[0].type).toBe("procedure_review_technical");
    expect(await getUnreadNotificationCount(technical)).toBe(1);

    await decideTechnicalReview(technical, versionId, "approved", "Revue technique conforme.");
    const qseNotifications = await getNotifications(qse);
    expect(qseNotifications).toHaveLength(1);
    expect(qseNotifications[0].type).toBe("procedure_review_qse");

    await markNotificationRead(technical, technicalNotifications[0].id);
    expect(await getUnreadNotificationCount(technical)).toBe(0);

    await markAllNotificationsRead(qse);
    expect(await getUnreadNotificationCount(qse)).toBe(0);

    const rows = await db
      .select({ id: notifications.id })
      .from(notifications)
      .where(eq(notifications.userId, technicalId));
    expect(rows).toHaveLength(1);
  });
});
