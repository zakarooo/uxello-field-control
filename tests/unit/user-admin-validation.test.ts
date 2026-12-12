import { describe, expect, it } from "vitest";
import {
  userCreateFormSchema,
  userPasswordResetFormSchema,
  userUpdateFormSchema,
} from "@/lib/validation";

const validCreate = {
  name: "Camille Rousseau",
  email: "Camille.Rousseau@Exemple.FR",
  jobTitle: "Responsable QSE",
  businessUnitId: "",
  password: "MotDePasse!2026",
  status: "active",
};

describe("validation de l'administration des utilisateurs", () => {
  it("accepte un compte valide et normalise l'e-mail", () => {
    const parsed = userCreateFormSchema.safeParse(validCreate);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.email).toBe("camille.rousseau@exemple.fr");
      expect(parsed.data.businessUnitId).toBeNull();
    }
  });

  it("refuse un mot de passe de moins de dix caractères", () => {
    const parsed = userCreateFormSchema.safeParse({ ...validCreate, password: "court" });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues[0]?.message).toMatch(/10 caractères/);
    }
  });

  it("refuse un e-mail invalide", () => {
    expect(
      userCreateFormSchema.safeParse({ ...validCreate, email: "pas-un-email" }).success,
    ).toBe(false);
  });

  it("refuse un statut inconnu", () => {
    expect(
      userCreateFormSchema.safeParse({ ...validCreate, status: "invited" }).success,
    ).toBe(false);
  });

  it("exige un identifiant pour la mise à jour", () => {
    expect(
      userUpdateFormSchema.safeParse({
        userId: "",
        name: "Camille Rousseau",
        jobTitle: "",
        businessUnitId: "",
        status: "active",
      }).success,
    ).toBe(false);
  });

  it("accepte une mise à jour valide et suspendue", () => {
    const parsed = userUpdateFormSchema.safeParse({
      userId: "user-1",
      name: "Camille Rousseau",
      jobTitle: "",
      businessUnitId: "00000000-0000-4000-8000-000000000001",
      status: "suspended",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.jobTitle).toBeNull();
      expect(parsed.data.status).toBe("suspended");
    }
  });

  it("valide la réinitialisation du mot de passe", () => {
    expect(
      userPasswordResetFormSchema.safeParse({ userId: "user-1", password: "court" }).success,
    ).toBe(false);
    expect(
      userPasswordResetFormSchema.safeParse({
        userId: "user-1",
        password: "NouveauSecret!2026",
      }).success,
    ).toBe(true);
  });
});
