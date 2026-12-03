import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  memberships,
  membershipRoles,
  permissions,
  rolePermissions,
  roles,
  userSiteAssignments,
  users,
} from "@/db/schema";
import { hasAnyPermission, hasPermission, type PermissionCode } from "@/lib/permissions";
import { auth } from "@/server/auth";

export type AccessGrant = {
  membershipId: string;
  organizationId: string;
  businessUnitId: string | null;
  roleCodes: string[];
  permissions: Set<string>;
};

export type Actor = {
  userId: string;
  name: string;
  email: string;
  jobTitle: string | null;
  organizationId: string;
  grants: AccessGrant[];
  permissions: Set<string>;
  roleCodes: string[];
  siteIds: Set<string>;
  isAdmin: boolean;
};

export async function getActor(): Promise<Actor | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return null;

  const userRows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      jobTitle: users.jobTitle,
      status: users.status,
    })
    .from(users)
    .where(eq(users.id, session.user.id))
    .limit(1);

  const user = userRows[0];
  if (!user || user.status !== "active") return null;

  const membershipRows = await db
    .select({
      id: memberships.id,
      organizationId: memberships.organizationId,
      businessUnitId: memberships.businessUnitId,
    })
    .from(memberships)
    .where(and(eq(memberships.userId, user.id), eq(memberships.isActive, true)));

  if (membershipRows.length === 0) {
    return {
      userId: user.id,
      name: user.name,
      email: user.email,
      jobTitle: user.jobTitle,
      organizationId: "",
      grants: [],
      permissions: new Set(),
      roleCodes: [],
      siteIds: new Set(),
      isAdmin: false,
    };
  }

  const membershipIds = membershipRows.map((membership) => membership.id);

  const accessRows = await db
    .select({
      membershipId: membershipRoles.membershipId,
      roleCode: roles.code,
      permissionCode: permissions.code,
    })
    .from(membershipRoles)
    .innerJoin(roles, eq(membershipRoles.roleId, roles.id))
    .leftJoin(rolePermissions, eq(rolePermissions.roleId, roles.id))
    .leftJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
    .where(inArray(membershipRoles.membershipId, membershipIds));

  const siteRows = await db
    .select({ siteId: userSiteAssignments.siteId })
    .from(userSiteAssignments)
    .where(eq(userSiteAssignments.userId, user.id));

  const grants: AccessGrant[] = membershipRows.map((membership) => {
    const rows = accessRows.filter((row) => row.membershipId === membership.id);
    return {
      membershipId: membership.id,
      organizationId: membership.organizationId,
      businessUnitId: membership.businessUnitId,
      roleCodes: [...new Set(rows.map((row) => row.roleCode))],
      permissions: new Set(rows.map((row) => row.permissionCode).filter((code): code is string => Boolean(code))),
    };
  });

  const organizationId = grants[0]?.organizationId ?? "";
  const permissionSet = new Set(grants.flatMap((grant) => [...grant.permissions]));
  const roleCodes = [...new Set(grants.flatMap((grant) => grant.roleCodes))];

  return {
    userId: user.id,
    name: user.name,
    email: user.email,
    jobTitle: user.jobTitle,
    organizationId,
    grants: grants.filter((grant) => grant.organizationId === organizationId),
    permissions: permissionSet,
    roleCodes,
    siteIds: new Set(siteRows.map((row) => row.siteId)),
    isAdmin: roleCodes.includes("admin"),
  };
}

export const requireActor = cache(async (): Promise<Actor> => {
  const actor = await getActor();
  if (!actor) redirect("/login");
  if (!actor.organizationId || actor.grants.length === 0) redirect("/forbidden");
  return actor;
});

export function can(actor: Actor, permission: PermissionCode): boolean {
  return hasPermission(actor.permissions, permission);
}

export function canAny(actor: Actor, required: readonly PermissionCode[]): boolean {
  return hasAnyPermission(actor.permissions, required);
}

export function canInBusinessUnit(
  actor: Actor,
  permission: PermissionCode,
  businessUnitId: string | null,
): boolean {
  return actor.grants.some(
    (grant) =>
      hasPermission(grant.permissions, permission) &&
      (grant.businessUnitId === null || grant.businessUnitId === businessUnitId),
  );
}

export function requirePermission(actor: Actor, permission: PermissionCode): void {
  if (!can(actor, permission)) redirect("/forbidden");
}

export function requireAnyPermission(actor: Actor, required: readonly PermissionCode[]): void {
  if (!canAny(actor, required)) redirect("/forbidden");
}
