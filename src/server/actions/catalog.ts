"use server";

import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  attachments,
  buildings,
  businessUnits,
  contacts,
  customers,
  equipment,
  equipmentCategories,
  equipmentDocuments,
  sites,
  zones,
} from "@/db/schema";
import { PERMISSIONS } from "@/lib/permissions";
import {
  buildingFormSchema,
  contactFormSchema,
  customerFormSchema,
  equipmentDocumentFormSchema,
  equipmentFormSchema,
  formObject,
  siteFormSchema,
  zoneFormSchema,
} from "@/lib/validation";
import { requireActor, requirePermission } from "@/server/auth/actor";
import { getVisibleSiteIds } from "@/server/auth/scope";
import { writeAudit } from "@/server/audit";
import { deleteDocument, storeDocument } from "@/server/storage/local";

function fail(path: string, message: string): never {
  const separator = path.includes("?") ? "&" : "?";
  redirect(`${path}${separator}error=${encodeURIComponent(message)}`);
}

function firstError(error: { issues: Array<{ message: string }> }): string {
  return error.issues[0]?.message ?? "Données invalides.";
}

async function assertSiteAccess(
  actor: Awaited<ReturnType<typeof requireActor>>,
  siteId: string,
) {
  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && !scope.ids.includes(siteId)) redirect("/forbidden");
}

function allowedBusinessUnitIds(
  actor: Awaited<ReturnType<typeof requireActor>>,
): "all" | string[] {
  if (
    actor.permissions.has(PERMISSIONS.WORK_ORDER_READ_ALL) ||
    actor.permissions.has(PERMISSIONS.ADMIN_MANAGE)
  ) {
    return "all";
  }
  return [
    ...new Set(
      actor.grants
        .filter((grant) => grant.permissions.has(PERMISSIONS.WORK_ORDER_READ_BU))
        .map((grant) => grant.businessUnitId)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
}

function canUseBusinessUnit(
  actor: Awaited<ReturnType<typeof requireActor>>,
  businessUnitId: string,
): boolean {
  const allowed = allowedBusinessUnitIds(actor);
  return allowed === "all" || allowed.includes(businessUnitId);
}

async function equipmentLocationError(
  siteId: string,
  buildingId: string | null,
  zoneId: string | null,
): Promise<string | null> {
  if (buildingId) {
    const building = await db
      .select({ siteId: buildings.siteId })
      .from(buildings)
      .where(eq(buildings.id, buildingId))
      .limit(1);
    if (!building[0] || building[0].siteId !== siteId) return "Bâtiment invalide pour ce site.";
  }
  if (zoneId) {
    const zone = await db
      .select({ siteId: buildings.siteId })
      .from(zones)
      .innerJoin(buildings, eq(zones.buildingId, buildings.id))
      .where(eq(zones.id, zoneId))
      .limit(1);
    if (!zone[0] || zone[0].siteId !== siteId) return "Zone invalide pour ce site.";
  }
  return null;
}

async function audit(
  actor: Awaited<ReturnType<typeof requireActor>>,
  action: "create" | "update",
  entityType: string,
  entityId: string,
  after: Record<string, unknown>,
  before?: Record<string, unknown>,
) {
  await writeAudit({
    organizationId: actor.organizationId,
    actorId: actor.userId,
    action,
    entityType,
    entityId,
    before: before ?? null,
    after,
  }).catch((error) => console.error("Audit CRUD échoué", error));
}

function revalidateCatalog(...paths: string[]) {
  for (const path of ["/clients", "/equipment", ...paths]) revalidatePath(path);
}

/* -------------------------------------------------------------------------- */
/* Clients                                                                    */
/* -------------------------------------------------------------------------- */

export async function createCustomerAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.CUSTOMER_MANAGE);
  const parsed = customerFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail("/clients/new", firstError(parsed.error));

  if (parsed.data.businessUnitId) {
    const unit = await db
      .select({ id: businessUnits.id })
      .from(businessUnits)
      .where(
        and(
          eq(businessUnits.id, parsed.data.businessUnitId),
          eq(businessUnits.organizationId, actor.organizationId),
        ),
      )
      .limit(1);
    if (!unit[0]) fail("/clients/new", "Entité invalide.");
    if (!canUseBusinessUnit(actor, parsed.data.businessUnitId)) {
      fail("/clients/new", "Vous ne pouvez pas rattacher ce client à cette entité.");
    }
  }

  const [created] = await db
    .insert(customers)
    .values({
      organizationId: actor.organizationId,
      businessUnitId:
        parsed.data.businessUnitId ??
        actor.grants.find((grant) => grant.businessUnitId)?.businessUnitId ??
        null,
      name: parsed.data.name,
      code: parsed.data.code,
      contactEmail: parsed.data.contactEmail,
      contactPhone: parsed.data.contactPhone,
      address: parsed.data.address,
      isDemo: true,
    })
    .returning({ id: customers.id });

  await audit(actor, "create", "customer", created.id, { ...parsed.data });
  revalidateCatalog("/clients");
  redirect(`/clients/${created.id}`);
}

export async function updateCustomerAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.CUSTOMER_MANAGE);
  const customerId = String(formData.get("customerId") ?? "");
  const parsed = customerFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(`/clients/${customerId}/edit`, firstError(parsed.error));

  const existing = await db
    .select()
    .from(customers)
    .where(and(eq(customers.id, customerId), eq(customers.organizationId, actor.organizationId)))
    .limit(1);
  if (!existing[0]) redirect("/forbidden");

  if (parsed.data.businessUnitId) {
    const unit = await db
      .select({ id: businessUnits.id })
      .from(businessUnits)
      .where(
        and(
          eq(businessUnits.id, parsed.data.businessUnitId),
          eq(businessUnits.organizationId, actor.organizationId),
        ),
      )
      .limit(1);
    if (!unit[0]) fail(`/clients/${customerId}/edit`, "Entité invalide.");
    if (!canUseBusinessUnit(actor, parsed.data.businessUnitId)) {
      fail(`/clients/${customerId}/edit`, "Vous ne pouvez pas rattacher ce client à cette entité.");
    }
  }

  await db
    .update(customers)
    .set({
      businessUnitId: parsed.data.businessUnitId,
      name: parsed.data.name,
      code: parsed.data.code,
      contactEmail: parsed.data.contactEmail,
      contactPhone: parsed.data.contactPhone,
      address: parsed.data.address,
      updatedAt: new Date(),
    })
    .where(eq(customers.id, customerId));

  await audit(actor, "update", "customer", customerId, { ...parsed.data }, {
    name: existing[0].name,
    code: existing[0].code,
  });
  revalidateCatalog(`/clients/${customerId}`);
  redirect(`/clients/${customerId}`);
}

/* -------------------------------------------------------------------------- */
/* Sites                                                                      */
/* -------------------------------------------------------------------------- */

export async function createSiteAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.SITE_MANAGE);
  const parsed = siteFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(`/sites/new?customer=${formData.get("customerId") ?? ""}`, firstError(parsed.error));

  const customer = await db
    .select({ id: customers.id, businessUnitId: customers.businessUnitId })
    .from(customers)
    .where(
      and(
        eq(customers.id, parsed.data.customerId),
        eq(customers.organizationId, actor.organizationId),
      ),
    )
    .limit(1);
  if (!customer[0]) fail("/sites/new", "Client invalide.");
  if (
    customer[0].businessUnitId &&
    !canUseBusinessUnit(actor, customer[0].businessUnitId)
  ) {
    fail("/sites/new", "Ce client n'est pas dans votre périmètre.");
  }

  if (parsed.data.businessUnitId) {
    const unit = await db
      .select({ id: businessUnits.id })
      .from(businessUnits)
      .where(
        and(
          eq(businessUnits.id, parsed.data.businessUnitId),
          eq(businessUnits.organizationId, actor.organizationId),
        ),
      )
      .limit(1);
    if (!unit[0]) fail("/sites/new", "Entité invalide.");
    if (!canUseBusinessUnit(actor, parsed.data.businessUnitId)) {
      fail("/sites/new", "Vous ne pouvez pas rattacher ce site à cette entité.");
    }
  }

  const [created] = await db
    .insert(sites)
    .values({
      organizationId: actor.organizationId,
      businessUnitId: parsed.data.businessUnitId ?? customer[0].businessUnitId,
      customerId: parsed.data.customerId,
      name: parsed.data.name,
      code: parsed.data.code,
      address: parsed.data.address,
      postalCode: parsed.data.postalCode,
      city: parsed.data.city,
      accessNotes: parsed.data.accessNotes,
      isDemo: true,
    })
    .returning({ id: sites.id });

  await audit(actor, "create", "site", created.id, { ...parsed.data });
  revalidateCatalog(`/sites/${created.id}`, `/clients/${parsed.data.customerId}`);
  redirect(`/sites/${created.id}`);
}

export async function updateSiteAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.SITE_MANAGE);
  const siteId = String(formData.get("siteId") ?? "");
  const parsed = siteFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(`/sites/${siteId}/edit`, firstError(parsed.error));

  await assertSiteAccess(actor, siteId);
  const existing = await db
    .select()
    .from(sites)
    .where(and(eq(sites.id, siteId), eq(sites.organizationId, actor.organizationId)))
    .limit(1);
  if (!existing[0]) redirect("/forbidden");
  if (existing[0].customerId !== parsed.data.customerId) {
    fail(`/sites/${siteId}/edit`, "Le changement de client n'est pas autorisé depuis ce formulaire.");
  }

  if (parsed.data.businessUnitId) {
    const unit = await db
      .select({ id: businessUnits.id })
      .from(businessUnits)
      .where(
        and(
          eq(businessUnits.id, parsed.data.businessUnitId),
          eq(businessUnits.organizationId, actor.organizationId),
        ),
      )
      .limit(1);
    if (!unit[0]) fail(`/sites/${siteId}/edit`, "Entité invalide.");
    if (!canUseBusinessUnit(actor, parsed.data.businessUnitId)) {
      fail(`/sites/${siteId}/edit`, "Vous ne pouvez pas rattacher ce site à cette entité.");
    }
  }

  await db
    .update(sites)
    .set({
      businessUnitId: parsed.data.businessUnitId,
      name: parsed.data.name,
      code: parsed.data.code,
      address: parsed.data.address,
      postalCode: parsed.data.postalCode,
      city: parsed.data.city,
      accessNotes: parsed.data.accessNotes,
      updatedAt: new Date(),
    })
    .where(eq(sites.id, siteId));

  await audit(actor, "update", "site", siteId, { ...parsed.data }, {
    name: existing[0].name,
    code: existing[0].code,
  });
  revalidateCatalog(`/sites/${siteId}`, `/clients/${existing[0].customerId}`);
  redirect(`/sites/${siteId}`);
}

/* -------------------------------------------------------------------------- */
/* Bâtiments, zones et contacts                                               */
/* -------------------------------------------------------------------------- */

export async function createBuildingAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.SITE_MANAGE);
  const parsed = buildingFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(`/sites/${formData.get("siteId") ?? ""}`, firstError(parsed.error));
  await assertSiteAccess(actor, parsed.data.siteId);

  const [created] = await db
    .insert(buildings)
    .values({
      siteId: parsed.data.siteId,
      name: parsed.data.name,
      code: parsed.data.code,
      levels: parsed.data.levels ?? null,
    })
    .returning({ id: buildings.id });

  await audit(actor, "create", "building", created.id, { ...parsed.data });
  revalidateCatalog(`/sites/${parsed.data.siteId}`);
  redirect(`/sites/${parsed.data.siteId}`);
}

export async function createZoneAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.SITE_MANAGE);
  const parsed = zoneFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(`/sites/${formData.get("siteId") ?? ""}`, firstError(parsed.error));

  const building = await db
    .select({ siteId: buildings.siteId })
    .from(buildings)
    .where(eq(buildings.id, parsed.data.buildingId))
    .limit(1);
  if (!building[0]) fail(`/sites/${formData.get("siteId") ?? ""}`, "Bâtiment invalide.");
  await assertSiteAccess(actor, building[0].siteId);

  const [created] = await db
    .insert(zones)
    .values({
      buildingId: parsed.data.buildingId,
      name: parsed.data.name,
      code: parsed.data.code,
      zoneType: parsed.data.zoneType,
    })
    .returning({ id: zones.id });

  await audit(actor, "create", "zone", created.id, { ...parsed.data });
  revalidateCatalog(`/sites/${building[0].siteId}`);
  redirect(`/sites/${building[0].siteId}`);
}

export async function createContactAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.CUSTOMER_MANAGE);
  const parsed = contactFormSchema.safeParse(formObject(formData));
  const rawReturnTo = String(formData.get("returnTo") ?? "/clients");
  const fallback =
    rawReturnTo.startsWith("/") && !rawReturnTo.startsWith("//") ? rawReturnTo : "/clients";
  if (!parsed.success) fail(fallback, firstError(parsed.error));

  const customer = await db
    .select({ id: customers.id })
    .from(customers)
    .where(
      and(
        eq(customers.id, parsed.data.customerId),
        eq(customers.organizationId, actor.organizationId),
      ),
    )
    .limit(1);
  if (!customer[0]) fail(fallback, "Client invalide.");

  if (parsed.data.siteId) {
    const site = await db
      .select({ customerId: sites.customerId })
      .from(sites)
      .where(eq(sites.id, parsed.data.siteId))
      .limit(1);
    if (!site[0] || site[0].customerId !== parsed.data.customerId) {
      fail(fallback, "Site invalide pour ce client.");
    }
    await assertSiteAccess(actor, parsed.data.siteId);
  }

  const [created] = await db
    .insert(contacts)
    .values({
      customerId: parsed.data.customerId,
      siteId: parsed.data.siteId,
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      role: parsed.data.role,
      email: parsed.data.email,
      phone: parsed.data.phone,
      isPrimary: false,
    })
    .returning({ id: contacts.id });

  await audit(actor, "create", "contact", created.id, { ...parsed.data });
  revalidateCatalog(fallback);
  redirect(fallback);
}

/* -------------------------------------------------------------------------- */
/* Équipements                                                                */
/* -------------------------------------------------------------------------- */

export async function createEquipmentAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.EQUIPMENT_MANAGE);
  const parsed = equipmentFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(`/equipment/new?site=${formData.get("siteId") ?? ""}`, firstError(parsed.error));
  await assertSiteAccess(actor, parsed.data.siteId);

  const category = await db
    .select({ id: equipmentCategories.id })
    .from(equipmentCategories)
    .where(eq(equipmentCategories.id, parsed.data.categoryId))
    .limit(1);
  if (!category[0]) fail("/equipment/new", "Famille d'équipement invalide.");

  const locationError = await equipmentLocationError(
    parsed.data.siteId,
    parsed.data.buildingId,
    parsed.data.zoneId,
  );
  if (locationError) fail(`/equipment/new?site=${parsed.data.siteId}`, locationError);

  const [created] = await db
    .insert(equipment)
    .values({
      organizationId: actor.organizationId,
      siteId: parsed.data.siteId,
      buildingId: parsed.data.buildingId,
      zoneId: parsed.data.zoneId,
      categoryId: parsed.data.categoryId,
      internalRef: parsed.data.internalRef,
      serialNumber: parsed.data.serialNumber,
      brand: parsed.data.brand,
      model: parsed.data.model,
      locationNote: parsed.data.locationNote,
      installedAt: parsed.data.installedAt,
      status: parsed.data.status,
      qrToken: randomUUID(),
    })
    .returning({ id: equipment.id });

  await audit(actor, "create", "equipment", created.id, { ...parsed.data });
  revalidateCatalog(`/equipment/${created.id}`, `/sites/${parsed.data.siteId}`);
  redirect(`/equipment/${created.id}`);
}

export async function updateEquipmentAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.EQUIPMENT_MANAGE);
  const equipmentId = String(formData.get("equipmentId") ?? "");
  const parsed = equipmentFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(`/equipment/${equipmentId}/edit`, firstError(parsed.error));

  const existing = await db
    .select()
    .from(equipment)
    .where(and(eq(equipment.id, equipmentId), eq(equipment.organizationId, actor.organizationId)))
    .limit(1);
  if (!existing[0]) redirect("/forbidden");
  await assertSiteAccess(actor, existing[0].siteId);
  await assertSiteAccess(actor, parsed.data.siteId);

  const locationError = await equipmentLocationError(
    parsed.data.siteId,
    parsed.data.buildingId,
    parsed.data.zoneId,
  );
  if (locationError) fail(`/equipment/${equipmentId}/edit`, locationError);

  await db
    .update(equipment)
    .set({
      siteId: parsed.data.siteId,
      buildingId: parsed.data.buildingId,
      zoneId: parsed.data.zoneId,
      categoryId: parsed.data.categoryId,
      internalRef: parsed.data.internalRef,
      serialNumber: parsed.data.serialNumber,
      brand: parsed.data.brand,
      model: parsed.data.model,
      locationNote: parsed.data.locationNote,
      installedAt: parsed.data.installedAt,
      status: parsed.data.status,
      updatedAt: new Date(),
    })
    .where(eq(equipment.id, equipmentId));

  await audit(actor, "update", "equipment", equipmentId, { ...parsed.data }, {
    internalRef: existing[0].internalRef,
    siteId: existing[0].siteId,
  });
  revalidateCatalog(`/equipment/${equipmentId}`, `/sites/${parsed.data.siteId}`);
  redirect(`/equipment/${equipmentId}`);
}

export async function uploadEquipmentDocumentAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.EQUIPMENT_MANAGE);
  const equipmentId = String(formData.get("equipmentId") ?? "");
  const parsed = equipmentDocumentFormSchema.safeParse(formObject(formData));
  if (!parsed.success) fail(`/equipment/${equipmentId}`, firstError(parsed.error));

  const existing = await db
    .select({ id: equipment.id, siteId: equipment.siteId })
    .from(equipment)
    .where(and(eq(equipment.id, equipmentId), eq(equipment.organizationId, actor.organizationId)))
    .limit(1);
  if (!existing[0]) redirect("/forbidden");
  await assertSiteAccess(actor, existing[0].siteId);

  const file = formData.get("file");
  if (!(file instanceof File)) fail(`/equipment/${equipmentId}`, "Aucun fichier fourni.");

  let stored;
  try {
    stored = await storeDocument(file, actor.organizationId);
  } catch (error) {
    fail(`/equipment/${equipmentId}`, error instanceof Error ? error.message : "Fichier invalide.");
  }

  try {
    const [attachment] = await db
      .insert(attachments)
      .values({
        organizationId: actor.organizationId,
        uploadedBy: actor.userId,
        kind: stored.mimeType.startsWith("image/") ? "photo" : "document",
        fileName: stored.fileName,
        storageKey: stored.storageKey,
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        sha256: stored.sha256,
      })
      .returning({ id: attachments.id });

    const [link] = await db
      .insert(equipmentDocuments)
      .values({
        equipmentId,
        attachmentId: attachment.id,
        documentType: parsed.data.documentType,
        title: parsed.data.title,
      })
      .returning({ id: equipmentDocuments.id });

    await audit(actor, "create", "equipment_document", link.id, {
      equipmentId,
      title: parsed.data.title,
      fileName: stored.fileName,
    });
  } catch {
    await deleteDocument(stored.storageKey);
    fail(`/equipment/${equipmentId}`, "Impossible d'enregistrer le document.");
  }

  revalidateCatalog(`/equipment/${equipmentId}`);
  redirect(`/equipment/${equipmentId}?upload=ok`);
}

