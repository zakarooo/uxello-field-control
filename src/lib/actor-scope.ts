export type MembershipCandidate = {
  id: string;
  organizationId: string;
  businessUnitId: string | null;
  createdAt: Date;
};

/**
 * Sélectionne l'organisation active de façon déterministe.
 * En l'absence de sélecteur multi-organisations, la première adhésion créée
 * est utilisée, avec l'identifiant comme second critère stable.
 */
export function selectActiveOrganization(
  memberships: ReadonlyArray<MembershipCandidate>,
): string | null {
  if (memberships.length === 0) return null;
  const [first] = [...memberships].sort((left, right) => {
    const timeDelta = left.createdAt.getTime() - right.createdAt.getTime();
    return timeDelta !== 0 ? timeDelta : left.id.localeCompare(right.id);
  });
  return first.organizationId;
}

export function membershipsForOrganization<T extends { organizationId: string }>(
  memberships: ReadonlyArray<T>,
  organizationId: string,
): T[] {
  return memberships.filter((membership) => membership.organizationId === organizationId);
}
