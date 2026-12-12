"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { PERMISSIONS } from "@/lib/permissions";
import {
  formObject,
  userCreateFormSchema,
  userPasswordResetFormSchema,
  userUpdateFormSchema,
} from "@/lib/validation";
import { requireActor, requirePermission } from "@/server/auth/actor";
import {
  createOrganizationUser,
  resetOrganizationUserPassword,
  updateOrganizationUser,
} from "@/server/services/user-admin";

function fail(path: string, message: string): never {
  const separator = path.includes("?") ? "&" : "?";
  redirect(`${path}${separator}error=${encodeURIComponent(message)}`);
}

function firstError(error: { issues: Array<{ message: string }> }): string {
  return error.issues[0]?.message ?? "Données invalides.";
}

function stringList(formData: FormData, name: string): string[] {
  return formData.getAll(name).filter((value): value is string => typeof value === "string");
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Opération impossible.";
}

export async function createUserAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.ADMIN_MANAGE);
  const parsed = userCreateFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail("/admin/users/new", firstError(parsed.error));

  try {
    await createOrganizationUser(actor, {
      ...parsed.data,
      roleCodes: stringList(formData, "roleCodes"),
      siteIds: stringList(formData, "siteIds"),
    });
  } catch (error) {
    fail("/admin/users/new", errorMessage(error));
  }

  revalidatePath("/admin");
  redirect(`/admin?success=${encodeURIComponent("Utilisateur créé.")}`);
}

export async function updateUserAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.ADMIN_MANAGE);
  const parsed = userUpdateFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail("/admin", firstError(parsed.error));
  const path = `/admin/users/${parsed.data.userId}`;

  try {
    await updateOrganizationUser(actor, {
      ...parsed.data,
      roleCodes: stringList(formData, "roleCodes"),
      siteIds: stringList(formData, "siteIds"),
    });
  } catch (error) {
    fail(path, errorMessage(error));
  }

  revalidatePath("/admin");
  revalidatePath(path);
  redirect(`${path}?success=${encodeURIComponent("Utilisateur mis à jour.")}`);
}

export async function resetUserPasswordAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.ADMIN_MANAGE);
  const parsed = userPasswordResetFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail("/admin", firstError(parsed.error));
  const path = `/admin/users/${parsed.data.userId}`;

  try {
    await resetOrganizationUserPassword(actor, parsed.data);
  } catch (error) {
    fail(path, errorMessage(error));
  }

  if (parsed.data.userId === actor.userId) {
    redirect("/login?reset=1");
  }

  revalidatePath(path);
  redirect(`${path}?success=${encodeURIComponent("Mot de passe réinitialisé.")}`);
}
