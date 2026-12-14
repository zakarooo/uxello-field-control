import { describe, expect, it } from "vitest";
import { getMobileNavigation, getNavigationFor } from "@/lib/navigation";
import { PERMISSIONS } from "@/lib/permissions";

describe("navigation selon les permissions", () => {
  it("ne retourne aucune section sans permission", () => {
    expect(getNavigationFor(new Set())).toEqual([]);
  });

  it("affiche uniquement le tableau de bord avec dashboard:read", () => {
    const sections = getNavigationFor(new Set([PERMISSIONS.DASHBOARD_READ]));
    expect(sections).toHaveLength(1);
    expect(sections[0]?.items.map((item) => item.href)).toEqual(["/dashboard"]);
  });

  it("affiche les statistiques avec stats:read", () => {
    const sections = getNavigationFor(new Set([PERMISSIONS.STATS_READ]));
    expect(sections.flatMap((section) => section.items.map((item) => item.href))).toEqual([
      "/stats",
    ]);
  });

  it("affiche les interventions avec une permission de lecture affectée", () => {
    const sections = getNavigationFor(new Set([PERMISSIONS.WORK_ORDER_READ_ASSIGNED]));
    expect(sections.flatMap((section) => section.items.map((item) => item.href))).toContain(
      "/work-orders",
    );
  });

  it("affiche l'administration avec admin:manage", () => {
    const sections = getNavigationFor(new Set([PERMISSIONS.ADMIN_MANAGE]));
    expect(sections.flatMap((section) => section.items.map((item) => item.href))).toContain(
      "/admin",
    );
  });

  it("limite la navigation mobile à cinq entrées prioritaires", () => {
    const all = new Set(Object.values(PERMISSIONS));
    const mobile = getMobileNavigation(all);
    expect(mobile).toHaveLength(5);
    expect(mobile.map((item) => item.href)).toEqual([
      "/dashboard",
      "/work-orders",
      "/equipment",
      "/anomalies",
      "/clients",
    ]);
  });

  it("respecte les permissions pour la navigation mobile", () => {
    const mobile = getMobileNavigation(new Set([PERMISSIONS.DASHBOARD_READ]));
    expect(mobile.map((item) => item.href)).toEqual(["/dashboard"]);
  });
});
