import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("utilitaires de classe", () => {
  it("fusionne les valeurs truthy", () => {
    expect(cn("a", "b")).toBe("a b");
  });

  it("ignore null, undefined et false", () => {
    expect(cn("a", null, undefined, false, "b")).toBe("a b");
  });

  it("retourne une chaîne vide sans valeur", () => {
    expect(cn(null, false)).toBe("");
  });
});
