import { describe, expect, it } from "vitest";
import {
  PERMISSIONS,
  PERMISSION_DEFINITIONS,
  ROLE_DEFINITIONS,
  hasAnyPermission,
  hasPermission,
} from "@/lib/permissions";

describe("référentiel des permissions", () => {
  it("déclare des codes uniques", () => {
    const codes = PERMISSION_DEFINITIONS.map((permission) => permission.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("ne référence que des permissions connues dans les rôles", () => {
    const known = new Set<string>(Object.values(PERMISSIONS));
    for (const role of ROLE_DEFINITIONS) {
      for (const permission of role.permissions) {
        expect(known.has(permission), `${role.code} référence ${permission}`).toBe(true);
      }
    }
  });

  it("attribue toutes les permissions à l'administrateur", () => {
    const admin = ROLE_DEFINITIONS.find((role) => role.code === "admin");
    expect(admin).toBeDefined();
    expect(new Set(admin?.permissions)).toEqual(new Set(Object.values(PERMISSIONS)));
  });

  it("limite le technicien aux interventions affectées", () => {
    const technician = ROLE_DEFINITIONS.find((role) => role.code === "technician");
    expect(technician).toBeDefined();
    expect(hasPermission(technician!.permissions, PERMISSIONS.WORK_ORDER_READ_ASSIGNED)).toBe(true);
    expect(hasPermission(technician!.permissions, PERMISSIONS.WORK_ORDER_READ_ALL)).toBe(false);
    expect(hasPermission(technician!.permissions, PERMISSIONS.ADMIN_MANAGE)).toBe(false);
  });

  it("limite le responsable client à la lecture de ses sites", () => {
    const client = ROLE_DEFINITIONS.find((role) => role.code === "client_site_rep");
    expect(client).toBeDefined();
    expect(hasPermission(client!.permissions, PERMISSIONS.WORK_ORDER_READ_SITE)).toBe(true);
    expect(hasPermission(client!.permissions, PERMISSIONS.WORK_ORDER_MANAGE)).toBe(false);
    expect(hasPermission(client!.permissions, PERMISSIONS.ANOMALY_CREATE)).toBe(false);
  });

  it("gère les combinaisons de permissions", () => {
    expect(hasAnyPermission([PERMISSIONS.DASHBOARD_READ], [PERMISSIONS.ADMIN_MANAGE, PERMISSIONS.DASHBOARD_READ])).toBe(true);
    expect(hasAnyPermission([], [PERMISSIONS.ADMIN_MANAGE])).toBe(false);
  });

  it("prépare la séparation rédaction / revue technique / revue QSE / publication", () => {
    const role = (code: string) => ROLE_DEFINITIONS.find((entry) => entry.code === code)!;

    expect(hasPermission(role("qse").permissions, PERMISSIONS.PROCEDURE_REVIEW_QSE)).toBe(true);
    expect(hasPermission(role("qse").permissions, PERMISSIONS.PROCEDURE_REVIEW_TECHNICAL)).toBe(false);
    expect(hasPermission(role("business_manager").permissions, PERMISSIONS.PROCEDURE_REVIEW_TECHNICAL)).toBe(true);
    expect(hasPermission(role("works_supervisor").permissions, PERMISSIONS.PROCEDURE_REVIEW_TECHNICAL)).toBe(true);
    expect(hasPermission(role("director").permissions, PERMISSIONS.PROCEDURE_PUBLISH)).toBe(true);
    expect(hasPermission(role("director").permissions, PERMISSIONS.PROCEDURE_AUTHOR)).toBe(false);
    expect(hasPermission(role("technician").permissions, PERMISSIONS.PROCEDURE_AUTHOR)).toBe(false);

    for (const entry of ROLE_DEFINITIONS.filter((role) => role.code !== "admin")) {
      const bothReviews =
        hasPermission(entry.permissions, PERMISSIONS.PROCEDURE_REVIEW_TECHNICAL) &&
        hasPermission(entry.permissions, PERMISSIONS.PROCEDURE_REVIEW_QSE);
      expect(bothReviews, `${entry.code} cumule les deux revues`).toBe(false);
    }
  });
});
