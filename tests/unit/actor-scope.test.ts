import { describe, expect, it } from "vitest";
import {
  membershipsForOrganization,
  selectActiveOrganization,
} from "@/lib/actor-scope";

const memberships = [
  {
    id: "membership-b",
    organizationId: "org-b",
    businessUnitId: null,
    createdAt: new Date("2026-02-01T00:00:00Z"),
  },
  {
    id: "membership-a",
    organizationId: "org-a",
    businessUnitId: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
  },
];

describe("sélection de l'organisation active", () => {
  it("sélectionne la première adhésion créée de façon déterministe", () => {
    expect(selectActiveOrganization(memberships)).toBe("org-a");
    expect(selectActiveOrganization([...memberships].reverse())).toBe("org-a");
  });

  it("utilise l'identifiant comme second critère stable", () => {
    const sameDate = new Date("2026-01-01T00:00:00Z");
    expect(
      selectActiveOrganization([
        { ...memberships[0], id: "z", createdAt: sameDate },
        { ...memberships[1], id: "a", createdAt: sameDate },
      ]),
    ).toBe("org-a");
  });

  it("ne retourne que les adhésions de l'organisation active", () => {
    expect(membershipsForOrganization(memberships, "org-a").map((row) => row.id)).toEqual([
      "membership-a",
    ]);
  });

  it("retourne null sans adhésion", () => {
    expect(selectActiveOrganization([])).toBeNull();
  });
});
