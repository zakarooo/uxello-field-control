import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { PERMISSIONS } from "@/lib/permissions";
import type { Actor } from "@/server/auth/actor";
import {
  canAuthorProcedure,
  canPublishProcedure,
  canReviewQse,
  canReviewTechnical,
  canSuspendProcedure,
  EDITABLE_PROCEDURE_STATUSES,
  PROCEDURE_PHASE_KEYS,
} from "@/lib/procedure-workflow";

function actor(permissions: string[]): Actor {
  const set = new Set(permissions);
  return {
    userId: randomUUID(),
    name: "Acteur workflow",
    email: "workflow@test.local",
    jobTitle: null,
    organizationId: randomUUID(),
    grants: [
      {
        membershipId: randomUUID(),
        organizationId: randomUUID(),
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

describe("permissions du workflow modes opératoires", () => {
  it("distingue rédaction, revue technique, revue QSE, publication et suspension", () => {
    const author = actor([PERMISSIONS.PROCEDURE_AUTHOR]);
    const technical = actor([PERMISSIONS.PROCEDURE_REVIEW_TECHNICAL]);
    const qse = actor([PERMISSIONS.PROCEDURE_REVIEW_QSE]);
    const director = actor([PERMISSIONS.PROCEDURE_PUBLISH, PERMISSIONS.PROCEDURE_SUSPEND]);
    const technician = actor([PERMISSIONS.WORK_ORDER_EXECUTE]);

    expect(canAuthorProcedure(author)).toBe(true);
    expect(canReviewTechnical(technical)).toBe(true);
    expect(canReviewTechnical(qse)).toBe(false);
    expect(canReviewQse(qse)).toBe(true);
    expect(canReviewQse(technical)).toBe(false);
    expect(canPublishProcedure(director)).toBe(true);
    expect(canPublishProcedure(author)).toBe(false);
    expect(canSuspendProcedure(director)).toBe(true);
    expect(canAuthorProcedure(technician)).toBe(false);
  });

  it("réserve la modification aux brouillons et versions à corriger", () => {
    expect(EDITABLE_PROCEDURE_STATUSES.has("draft")).toBe(true);
    expect(EDITABLE_PROCEDURE_STATUSES.has("to_correct")).toBe(true);
    expect(EDITABLE_PROCEDURE_STATUSES.has("in_technical_review")).toBe(false);
    expect(EDITABLE_PROCEDURE_STATUSES.has("published")).toBe(false);
  });

  it("déclare les cinq phases du mode opératoire", () => {
    expect(PROCEDURE_PHASE_KEYS).toEqual([
      "preparation",
      "safety",
      "execution",
      "control",
      "return_to_service",
    ]);
  });
});
