import { describe, expect, it } from "vitest";
import { parseDashboardFilters, parseListFilters } from "@/lib/filters";

const validUuid = "00000000-0000-4000-8000-000000000001";

describe("filtres du tableau de bord", () => {
  it("applique la période par défaut de 90 jours", () => {
    const filters = parseDashboardFilters({});
    expect(filters.period).toBe("90");
    expect(filters.fromDate).not.toBeNull();
  });

  it("accepte une période explicite", () => {
    expect(parseDashboardFilters({ period: "30" }).period).toBe("30");
    expect(parseDashboardFilters({ period: "all" }).fromDate).toBeNull();
  });

  it("ignore une période inconnue", () => {
    expect(parseDashboardFilters({ period: "an-2000" }).period).toBe("90");
  });

  it("valide les identifiants UUID", () => {
    const filters = parseDashboardFilters({
      customer: validUuid,
      site: "pas-un-uuid",
      activity: "preventive",
    });
    expect(filters.customerId).toBe(validUuid);
    expect(filters.siteId).toBeNull();
    expect(filters.activity).toBe("preventive");
  });

  it("ignore une activité inconnue", () => {
    expect(parseDashboardFilters({ activity: "inconnue" }).activity).toBeNull();
  });
});

describe("filtres de listes", () => {
  it("nettoie la recherche et valide le site", () => {
    const filters = parseListFilters({
      q: "  sprinkler  ",
      site: validUuid,
      status: "in_progress",
      severity: "critical",
    });
    expect(filters.q).toBe("sprinkler");
    expect(filters.siteId).toBe(validUuid);
    expect(filters.status).toBe("in_progress");
    expect(filters.severity).toBe("critical");
  });

  it("rejette un site invalide", () => {
    expect(parseListFilters({ site: "abc" }).siteId).toBeNull();
  });

  it("tronque une recherche trop longue", () => {
    const filters = parseListFilters({ q: "a".repeat(200) });
    expect(filters.q).toHaveLength(100);
  });
});
