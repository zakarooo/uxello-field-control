import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { db } from "@/db";
import {
  accounts,
  businessUnits,
  customers,
  memberships,
  membershipRoles,
  roles,
  sessions,
  sites,
  userSiteAssignments,
  users,
} from "@/db/schema";
import { PERMISSIONS } from "@/lib/permissions";
import type { Actor } from "@/server/auth/actor";
import { writeAuditTx } from "@/server/audit";

export type UserAdminOptions = {
  roles: Array<{ id: string; code: string; name: string; description: string | null }>;
  businessUnits: Array<{ id: string; name: string }>;
  sites: Array<{ id: string; name: string; customerName: string }>;
};

export type ManagedUser = {
  id: string;
  name: string;
  email: string;
  jobTitle: string | null;
  status: string;
  businessUnitId: string | null;
  roleCodes: string[];
  siteIds: string[];
};

export type CreateUserInput = {
  name: string;
  email: string;
  jobTitle: string | null;
  businessUnitId: string | null;
  status: "active" | "suspended";
  password: string;
  roleCodes: string[];
  siteIds: string[];
};

export type UpdateUserInput = {
  userId: string;
  name: string;
  jobTitle: string | null;
  businessUnitId: string | null;
  status: "active" | "suspended";
  roleCodes: string[];
  siteIds: string[];
};

function assertAdmin(actor: Actor): void {
  if (!actor.permissions.has(PERMISSIONS.ADMIN_MANAGE)) {
    throw new Error("Votre rôle ne permet pas d'administrer les comptes.");
  }
}

function uniqueCodes(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

async function resolveRoles(actor: Actor, codes: string[]) {
  const roleCodes = uniqueCodes(codes);
  if (roleCodes.length === 0) {
    throw new Error("Au moins un rôle est requis.");
  }
  if (roleCodes.includes("admin") && !actor.isAdmin) {
    throw new Error("Seul un administrateur peut attribuer le rôle administrateur.");
  }
  const rows = await db
    .select({ id: roles.id, code: roles.code })
    .from(roles)
    .where(inArray(roles.code, roleCodes));
  if (rows.length !== roleCodes.length) {
    throw new Error("Rôle inconnu dans le référentiel.");
  }
  return rows;
}

async function resolveSites(actor: Actor, siteIds: string[]): Promise<string[]> {
  const ids = [...new Set(siteIds.filter(Boolean))];
  if (ids.length === 0) return [];
  const rows = await db
    .select({ id: sites.id })
    .from(sites)
    .where(and(eq(sites.organizationId, actor.organizationId), inArray(sites.id, ids)));
  if (rows.length !== ids.length) {
    throw new Error("Site inconnu dans l'organisation.");
  }
  return rows.map((row) => row.id);
}

async function assertBusinessUnit(actor: Actor, businessUnitId: string | null): Promise<void> {
  if (!businessUnitId) return;
  const rows = await db
    .select({ id: businessUnits.id })
    .from(businessUnits)
    .where(
      and(
        eq(businessUnits.id, businessUnitId),
        eq(businessUnits.organizationId, actor.organizationId),
      ),
    )
    .limit(1);
  if (!rows[0]) throw new Error("Entité inconnue dans l'organisation.");
}

async function findMembership(actor: Actor, userId: string) {
  const rows = await db
    .select({ id: memberships.id, isActive: memberships.isActive })
    .from(memberships)
    .innerJoin(users, eq(memberships.userId, users.id))
    .where(and(eq(memberships.userId, userId), eq(memberships.organizationId, actor.organizationId)))
    .orderBy(asc(memberships.createdAt), asc(memberships.id))
    .limit(1);
  const membership = rows[0];
  if (!membership) throw new Error("Utilisateur hors de votre organisation.");
  return membership;
}

async function activeAdminCount(organizationId: string, excludedUserId: string): Promise<number> {
  const rows = await db
    .select({ userId: memberships.userId })
    .from(memberships)
    .innerJoin(membershipRoles, eq(membershipRoles.membershipId, memberships.id))
    .innerJoin(roles, eq(membershipRoles.roleId, roles.id))
    .innerJoin(users, eq(memberships.userId, users.id))
    .where(
      and(
        eq(memberships.organizationId, organizationId),
        eq(memberships.isActive, true),
        eq(users.status, "active"),
        eq(roles.code, "admin"),
      ),
    );
  return new Set(rows.map((row) => row.userId).filter((id) => id !== excludedUserId)).size;
}

export async function getUserAdminOptions(actor: Actor): Promise<UserAdminOptions> {
  assertAdmin(actor);
  const [roleRows, unitRows, siteRows] = await Promise.all([
    db
      .select({
        id: roles.id,
        code: roles.code,
        name: roles.name,
        description: roles.description,
      })
      .from(roles)
      .orderBy(desc(roles.level), asc(roles.name)),
    db
      .select({ id: businessUnits.id, name: businessUnits.name })
      .from(businessUnits)
      .where(eq(businessUnits.organizationId, actor.organizationId))
      .orderBy(asc(businessUnits.name)),
    db
      .select({ id: sites.id, name: sites.name, customerName: customers.name })
      .from(sites)
      .innerJoin(customers, eq(sites.customerId, customers.id))
      .where(eq(sites.organizationId, actor.organizationId))
      .orderBy(asc(customers.name), asc(sites.name)),
  ]);
  return { roles: roleRows, businessUnits: unitRows, sites: siteRows };
}

export async function getManagedUser(actor: Actor, userId: string): Promise<ManagedUser> {
  assertAdmin(actor);
  const membership = await findMembership(actor, userId);
  const [userRows, roleRows, siteRows] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        jobTitle: users.jobTitle,
        status: users.status,
        businessUnitId: memberships.businessUnitId,
      })
      .from(users)
      .innerJoin(memberships, eq(memberships.userId, users.id))
      .where(eq(memberships.id, membership.id))
      .limit(1),
    db
      .select({ code: roles.code })
      .from(membershipRoles)
      .innerJoin(roles, eq(membershipRoles.roleId, roles.id))
      .where(eq(membershipRoles.membershipId, membership.id)),
    db
      .select({ siteId: userSiteAssignments.siteId })
      .from(userSiteAssignments)
      .where(eq(userSiteAssignments.userId, userId)),
  ]);
  const user = userRows[0];
  if (!user) throw new Error("Utilisateur introuvable.");
  return {
    ...user,
    roleCodes: roleRows.map((row) => row.code),
    siteIds: siteRows.map((row) => row.siteId),
  };
}

export async function createOrganizationUser(
  actor: Actor,
  input: CreateUserInput,
): Promise<{ userId: string }> {
  assertAdmin(actor);
  const email = input.email.trim().toLowerCase();
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (existing[0]) {
    throw new Error("Un compte utilise déjà cet e-mail.");
  }
  await assertBusinessUnit(actor, input.businessUnitId);
  const roleRows = await resolveRoles(actor, input.roleCodes);
  const siteIds = await resolveSites(actor, input.siteIds);
  const passwordHash = await hashPassword(input.password);
  const userId = randomUUID();

  await db.transaction(async (tx) => {
    await tx.insert(users).values({
      id: userId,
      name: input.name,
      email,
      jobTitle: input.jobTitle,
      status: input.status,
    });
    await tx.insert(accounts).values({
      id: randomUUID(),
      accountId: userId,
      providerId: "credential",
      userId,
      password: passwordHash,
    });
    const [membership] = await tx
      .insert(memberships)
      .values({
        userId,
        organizationId: actor.organizationId,
        businessUnitId: input.businessUnitId,
        isActive: input.status === "active",
      })
      .returning({ id: memberships.id });
    if (!membership) throw new Error("Création de l'adhésion impossible.");
    await tx.insert(membershipRoles).values(
      roleRows.map((role) => ({ membershipId: membership.id, roleId: role.id })),
    );
    if (siteIds.length > 0) {
      await tx
        .insert(userSiteAssignments)
        .values(siteIds.map((siteId) => ({ userId, siteId })));
    }
    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "create",
      entityType: "user",
      entityId: userId,
      after: {
        email,
        name: input.name,
        status: input.status,
        roleCodes: roleRows.map((role) => role.code),
        siteIds,
      },
    });
  });

  return { userId };
}

export async function updateOrganizationUser(
  actor: Actor,
  input: UpdateUserInput,
): Promise<void> {
  assertAdmin(actor);
  const membership = await findMembership(actor, input.userId);
  await assertBusinessUnit(actor, input.businessUnitId);
  const roleRows = await resolveRoles(actor, input.roleCodes);
  const siteIds = await resolveSites(actor, input.siteIds);
  const isSelf = input.userId === actor.userId;

  if (isSelf) {
    if (input.status !== "active") {
      throw new Error("Vous ne pouvez pas désactiver votre propre compte.");
    }
    if (!roleRows.some((role) => role.code === "admin")) {
      throw new Error("Vous ne pouvez pas retirer votre propre rôle administrateur.");
    }
  }

  const currentRoles = await db
    .select({ code: roles.code })
    .from(membershipRoles)
    .innerJoin(roles, eq(membershipRoles.roleId, roles.id))
    .where(eq(membershipRoles.membershipId, membership.id));
  const wasAdmin = currentRoles.some((role) => role.code === "admin");
  const losesAdmin =
    wasAdmin && (input.status !== "active" || !roleRows.some((role) => role.code === "admin"));
  if (losesAdmin) {
    const remaining = await activeAdminCount(actor.organizationId, input.userId);
    if (remaining === 0) {
      throw new Error("Au moins un administrateur actif est requis dans l'organisation.");
    }
  }

  const before = await db
    .select({
      name: users.name,
      status: users.status,
      jobTitle: users.jobTitle,
      businessUnitId: memberships.businessUnitId,
    })
    .from(users)
    .innerJoin(memberships, eq(memberships.userId, users.id))
    .where(eq(memberships.id, membership.id))
    .limit(1);

  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({ name: input.name, jobTitle: input.jobTitle, status: input.status })
      .where(eq(users.id, input.userId));
    await tx
      .update(memberships)
      .set({
        businessUnitId: input.businessUnitId,
        isActive: input.status === "active",
      })
      .where(eq(memberships.id, membership.id));
    await tx.delete(membershipRoles).where(eq(membershipRoles.membershipId, membership.id));
    await tx.insert(membershipRoles).values(
      roleRows.map((role) => ({ membershipId: membership.id, roleId: role.id })),
    );
    await tx.delete(userSiteAssignments).where(eq(userSiteAssignments.userId, input.userId));
    if (siteIds.length > 0) {
      await tx
        .insert(userSiteAssignments)
        .values(siteIds.map((siteId) => ({ userId: input.userId, siteId })));
    }
    if (input.status !== "active") {
      await tx.delete(sessions).where(eq(sessions.userId, input.userId));
    }
    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "update",
      entityType: "user",
      entityId: input.userId,
      before: before[0] ?? null,
      after: {
        name: input.name,
        jobTitle: input.jobTitle,
        status: input.status,
        businessUnitId: input.businessUnitId,
        roleCodes: roleRows.map((role) => role.code),
        siteIds,
      },
    });
  });
}

export async function resetOrganizationUserPassword(
  actor: Actor,
  input: { userId: string; password: string },
): Promise<void> {
  assertAdmin(actor);
  await findMembership(actor, input.userId);
  const passwordHash = await hashPassword(input.password);

  await db.transaction(async (tx) => {
    const updated = await tx
      .update(accounts)
      .set({ password: passwordHash })
      .where(
        and(eq(accounts.userId, input.userId), eq(accounts.providerId, "credential")),
      )
      .returning({ id: accounts.id });
    if (updated.length === 0) {
      await tx.insert(accounts).values({
        id: randomUUID(),
        accountId: input.userId,
        providerId: "credential",
        userId: input.userId,
        password: passwordHash,
      });
    }
    await tx.delete(sessions).where(eq(sessions.userId, input.userId));
    await writeAuditTx(tx, {
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: "update",
      entityType: "user_credentials",
      entityId: input.userId,
      after: { passwordReset: true },
    });
  });
}
