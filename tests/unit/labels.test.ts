import { describe, expect, it } from "vitest";
import {
  addDays,
  formatDate,
  formatDateTime,
  formatFileSize,
  formatNumber,
  formatPercent,
  formatShortDate,
  initials,
  labelFor,
  roleLabel,
} from "@/lib/labels";

describe("libellés et formats", () => {
  it("retourne un libellé connu ou la clé", () => {
    expect(labelFor({ a: "Alpha" }, "a")).toBe("Alpha");
    expect(labelFor({ a: "Alpha" }, "b")).toBe("b");
  });

  it("retourne un tiret sans clé", () => {
    expect(labelFor({ a: "Alpha" }, null)).toBe("—");
    expect(labelFor({ a: "Alpha" }, undefined)).toBe("—");
  });

  it("résout un rôle connu et inconnu", () => {
    expect(roleLabel("admin")).not.toBe("admin");
    expect(roleLabel("role-inconnu")).toBe("role-inconnu");
  });

  it("formate les dates et refuse les valeurs invalides", () => {
    expect(formatDate("2026-12-14T10:00:00.000Z")).toMatch(/14\/12\/2026/);
    expect(formatDate(null)).toBe("—");
    expect(formatDate("pas-une-date")).toBe("—");
    expect(formatDateTime("2026-12-14T10:00:00.000Z")).toMatch(/14\/12\/2026/);
    expect(formatShortDate("2026-12-14T10:00:00.000Z")).toMatch(/14\s*déc/);
  });

  it("formate les pourcentages et les nombres en français", () => {
    expect(formatPercent(0.756)).toMatch(/76\s%/);
    expect(formatPercent(0.756, 1)).toMatch(/75,6\s%/);
    expect(formatNumber(1234)).toMatch(/1\s234/);
  });

  it("formate les tailles de fichier", () => {
    expect(formatFileSize(512)).toBe("512 o");
    expect(formatFileSize(2048)).toBe("2 Ko");
    expect(formatFileSize(1.5 * 1024 * 1024)).toBe("1.5 Mo");
  });

  it("calcule les initiales", () => {
    expect(initials("Camille Rousseau")).toBe("CR");
    expect(initials("  camille   rousseau  ")).toBe("CR");
    expect(initials("Camille")).toBe("C");
  });

  it("ajoute des jours sans muter la date source", () => {
    const source = new Date("2026-12-30T00:00:00.000Z");
    const next = addDays(source, 3);
    expect(next.toISOString().slice(0, 10)).toBe("2027-01-02");
    expect(source.toISOString().slice(0, 10)).toBe("2026-12-30");
  });
});
