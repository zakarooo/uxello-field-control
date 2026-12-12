import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { verifyPassword } from "better-auth/crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "@/db/client";
import {
  accounts,
  auditLogs,
  memberships,
  membershipRoles,
  organizations,
  permissions,
  rolePermissions,
  roles,
  sessions,
  users,
} from "@/db/schema";
import { PERMISSIONS } from "@/lib/permissions";
import type { Actor } from "@/server/auth/actor";
import {
  createOrganizationUser,
  resetOrganizationUserPassword,
  updateOrganizationUser,
} from "@/server/services/user-admin";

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

async function makeActor(input: {
  organizationId: string;
  userId?: string;
  permissions?: string[];
  isAdmin?: boolean;
}): Promise<Actor> {
  const userId = input.userId ?? randomUUID();
  const permissionSet = new Set(input.permissions ?? [PERMISSIONS.ADMIN_MANAGE]);
  await db
    .insert(users)
    .values({
      id: userId,
      name: "Administrateur de test",
      email: `admin-${userId}@test.local`,
      status: "active",
    })
    .onConflictDoNothing();
  return {
    userId,
    name: "Administrateur de test",
    email: "admin@test.local",
    jobTitle: null,
    organizationId: input.organizationId,
    grants: [
      {
        membershipId: randomUUID(),
        organizationId: input.organizationId,
        businessUnitId: null,
        roleCodes: ["admin"],
        permissions: permissionSet,
      },
    ],
    permissions: permissionSet,
    roleCodes: ["admin"],
    siteIds: new Set(),
    isAdmin: input.isAdmin ?? true,
  };
}

async function createOrganization(label: string) {
  const id = randomUUID();
  await db.insert(organizations).values({
    id,
    name: `Organisation ${label}`,
    slug: `org-${label}-${id}`,
  });
  return id;
}

async function createRole(code: string, permissionCodes: string[] = []): Promise<string> {
  const roleId = randomUUID();
  await db.insert(roles).values({
    id: roleId,
    code,
    name: `Rôle ${code}`,
    level: 10,
    isSystem: false,
  });
  for (const permissionCode of permissionCodes) {
    const [permission] = await db
      .insert(permissions)
      .values({
        code: permissionCode,
        resource: permissionCode.split(":")[0],
        action: permissionCode.split(":")[1],
        description: `Test ${permissionCode}`,
      })
      .onConflictDoNothing()
      .returning({ id: permissions.id });
    const existing =
      permission ??
      (
        await db
          .select({ id: permissions.id })
          .from(permissions)
          .where(eq(permissions.code, permissionCode))
          .limit(1)
      )[0];
    if (!existing) throw new Error(`Permission ${permissionCode} introuvable.`);
    await db
      .insert(rolePermissions)
      .values({ roleId, permissionId: existing.id })
      .onConflictDoNothing();
  }
  return roleId;
}

function uniqueCode(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}

describe("administration des utilisateurs", () => {
  it("crée un compte local avec rôle, adhésion et audit", async () => {
    const organizationId = await createOrganization("creation");
    const actor = await makeActor({ organizationId });
    const roleCode = uniqueCode("tech");
    await createRole(roleCode);

    const result = await createOrganizationUser(actor, {
      name: "Nouvelle Recrue",
      email: "Recrue@Test.Local",
      jobTitle: "Technicien",
      businessUnitId: null,
      status: "active",
      password: "MotDePasse!2026",
      roleCodes: [roleCode],
      siteIds: [],
    });

    const [user] = await db.select().from(users).where(eq(users.id, result.userId));
    expect(user?.email).toBe("recrue@test.local");
    expect(user?.status).toBe("active");

    const [account] = await db
      .select()
      .from(accounts)
      .where(eq(accounts.userId, result.userId));
    expect(account?.providerId).toBe("credential");
    expect(account?.password).not.toBe("MotDePasse!2026");
    expect(
      await verifyPassword({ hash: account?.password ?? "", password: "MotDePasse!2026" }),
    ).toBe(true);

    const [membership] = await db
      .select()
      .from(memberships)
      .where(eq(memberships.userId, result.userId));
    expect(membership?.organizationId).toBe(organizationId);
    expect(membership?.isActive).toBe(true);

    const assignedRoles = await db
      .select({ code: roles.code })
      .from(membershipRoles)
      .innerJoin(roles, eq(membershipRoles.roleId, roles.id))
      .where(eq(membershipRoles.membershipId, membership!.id));
    expect(assignedRoles.map((row) => row.code)).toEqual([roleCode]);

    const audits = await db
      .select({ action: auditLogs.action, entityType: auditLogs.entityType })
      .from(auditLogs)
      .where(eq(auditLogs.entityId, result.userId));
    expect(audits).toEqual([{ action: "create", entityType: "user" }]);
  });

  it("refuse un e-mail déjà utilisé", async () => {
    const organizationId = await createOrganization("doublon");
    const actor = await makeActor({ organizationId });
    const roleCode = uniqueCode("tech");
    await createRole(roleCode);
    const email = `doublon-${randomUUID().slice(0, 6)}@test.local`;

    await createOrganizationUser(actor, {
      name: "Premier Compte",
      email,
      jobTitle: null,
      businessUnitId: null,
      status: "active",
      password: "MotDePasse!2026",
      roleCodes: [roleCode],
      siteIds: [],
    });

    await expect(
      createOrganizationUser(actor, {
        name: "Deuxième Compte",
        email: email.toUpperCase(),
        jobTitle: null,
        businessUnitId: null,
        status: "active",
        password: "MotDePasse!2026",
        roleCodes: [roleCode],
        siteIds: [],
      }),
    ).rejects.toThrow(/déjà/);
  });

  it("refuse l'attribution du rôle admin par un non-administrateur", async () => {
    const organizationId = await createOrganization("role-admin");
    const actor = await makeActor({ organizationId, isAdmin: false });
    await createRole("admin");

    await expect(
      createOrganizationUser(actor, {
        name: "Faux Admin",
        email: `faux-admin-${randomUUID().slice(0, 6)}@test.local`,
        jobTitle: null,
        businessUnitId: null,
        status: "active",
        password: "MotDePasse!2026",
        roleCodes: ["admin"],
        siteIds: [],
      }),
    ).rejects.toThrow(/administrateur/);
  });

  it("refuse un rôle inconnu", async () => {
    const organizationId = await createOrganization("role-inconnu");
    const actor = await makeActor({ organizationId });

    await expect(
      createOrganizationUser(actor, {
        name: "Sans Rôle",
        email: `sans-role-${randomUUID().slice(0, 6)}@test.local`,
        jobTitle: null,
        businessUnitId: null,
        status: "active",
        password: "MotDePasse!2026",
        roleCodes: ["role-inexistant"],
        siteIds: [],
      }),
    ).rejects.toThrow(/inconnu/);
  });

  it("refuse de désactiver son propre compte", async () => {
    const organizationId = await createOrganization("auto-desactivation");
    const actor = await makeActor({ organizationId });
    const roleCode = uniqueCode("tech");
    await createRole(roleCode);
    const created = await createOrganizationUser(actor, {
      name: "Auto",
      email: `auto-${randomUUID().slice(0, 6)}@test.local`,
      jobTitle: null,
      businessUnitId: null,
      status: "active",
      password: "MotDePasse!2026",
      roleCodes: [roleCode],
      siteIds: [],
    });
    const selfActor = await makeActor({ organizationId, userId: created.userId });

    await expect(
      updateOrganizationUser(selfActor, {
        userId: created.userId,
        name: "Auto",
        jobTitle: null,
        businessUnitId: null,
        status: "suspended",
        roleCodes: [roleCode],
        siteIds: [],
      }),
    ).rejects.toThrow(/propre compte/);
  });

  it("refuse de retirer le dernier administrateur actif", async () => {
    const organizationId = await createOrganization("dernier-admin");
    const actor = await makeActor({ organizationId });
    const roleCode = uniqueCode("tech");
    await createRole(roleCode);
    const created = await createOrganizationUser(actor, {
      name: "Seul Admin",
      email: `seul-admin-${randomUUID().slice(0, 6)}@test.local`,
      jobTitle: null,
      businessUnitId: null,
      status: "active",
      password: "MotDePasse!2026",
      roleCodes: ["admin"],
      siteIds: [],
    });

    await expect(
      updateOrganizationUser(actor, {
        userId: created.userId,
        name: "Seul Admin",
        jobTitle: null,
        businessUnitId: null,
        status: "active",
        roleCodes: [roleCode],
        siteIds: [],
      }),
    ).rejects.toThrow(/administrateur actif/);
  });

  it("refuse un utilisateur d'une autre organisation", async () => {
    const organizationId = await createOrganization("org-a");
    const otherOrganizationId = await createOrganization("org-b");
    const actor = await makeActor({ organizationId });
    const roleCode = uniqueCode("tech");
    await createRole(roleCode);
    const created = await createOrganizationUser(
      await makeActor({ organizationId: otherOrganizationId }),
      {
        name: "Hors Org",
        email: `hors-org-${randomUUID().slice(0, 6)}@test.local`,
        jobTitle: null,
        businessUnitId: null,
        status: "active",
        password: "MotDePasse!2026",
        roleCodes: [roleCode],
        siteIds: [],
      },
    );

    await expect(
      updateOrganizationUser(actor, {
        userId: created.userId,
        name: "Hors Org",
        jobTitle: null,
        businessUnitId: null,
        status: "active",
        roleCodes: [roleCode],
        siteIds: [],
      }),
    ).rejects.toThrow(/organisation/);
  });

  it("suspend un compte, désactive l'adhésion et supprime les sessions", async () => {
    const organizationId = await createOrganization("suspension");
    const actor = await makeActor({ organizationId });
    const roleCode = uniqueCode("tech");
    await createRole(roleCode);
    const created = await createOrganizationUser(actor, {
      name: "À Suspendre",
      email: `suspendu-${randomUUID().slice(0, 6)}@test.local`,
      jobTitle: null,
      businessUnitId: null,
      status: "active",
      password: "MotDePasse!2026",
      roleCodes: [roleCode],
      siteIds: [],
    });
    await db.insert(sessions).values({
      id: randomUUID(),
      token: randomUUID(),
      userId: created.userId,
      expiresAt: new Date(Date.now() + 3_600_000),
    });

    await updateOrganizationUser(actor, {
      userId: created.userId,
      name: "À Suspendre",
      jobTitle: null,
      businessUnitId: null,
      status: "suspended",
      roleCodes: [roleCode],
      siteIds: [],
    });

    const [user] = await db.select().from(users).where(eq(users.id, created.userId));
    expect(user?.status).toBe("suspended");
    const [membership] = await db
      .select()
      .from(memberships)
      .where(eq(memberships.userId, created.userId));
    expect(membership?.isActive).toBe(false);
    const remaining = await db
      .select({ id: sessions.id })
      .from(sessions)
      .where(eq(sessions.userId, created.userId));
    expect(remaining).toHaveLength(0);
  });

  it("réinitialise le mot de passe et invalide les sessions", async () => {
    const organizationId = await createOrganization("reset");
    const actor = await makeActor({ organizationId });
    const roleCode = uniqueCode("tech");
    await createRole(roleCode);
    const created = await createOrganizationUser(actor, {
      name: "Reset",
      email: `reset-${randomUUID().slice(0, 6)}@test.local`,
      jobTitle: null,
      businessUnitId: null,
      status: "active",
      password: "MotDePasse!2026",
      roleCodes: [roleCode],
      siteIds: [],
    });
    await db.insert(sessions).values({
      id: randomUUID(),
      token: randomUUID(),
      userId: created.userId,
      expiresAt: new Date(Date.now() + 3_600_000),
    });

    await resetOrganizationUserPassword(actor, {
      userId: created.userId,
      password: "NouveauSecret!2026",
    });

    const [account] = await db
      .select()
      .from(accounts)
      .where(
        and(eq(accounts.userId, created.userId), eq(accounts.providerId, "credential")),
      );
    expect(
      await verifyPassword({
        hash: account?.password ?? "",
        password: "NouveauSecret!2026",
      }),
    ).toBe(true);
    const remaining = await db
      .select({ id: sessions.id })
      .from(sessions)
      .where(eq(sessions.userId, created.userId));
    expect(remaining).toHaveLength(0);
  });

  it("refuse un acteur sans permission d'administration", async () => {
    const organizationId = await createOrganization("sans-permission");
    const actor = await makeActor({ organizationId, permissions: [PERMISSIONS.CUSTOMER_READ] });

    await expect(
      createOrganizationUser(actor, {
        name: "Interdit",
        email: `interdit-${randomUUID().slice(0, 6)}@test.local`,
        jobTitle: null,
        businessUnitId: null,
        status: "active",
        password: "MotDePasse!2026",
        roleCodes: ["admin"],
        siteIds: [],
      }),
    ).rejects.toThrow(/administrer/);
  });
});
