import { and, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  anomalies,
  attachments,
  buildings,
  businessUnits,
  contacts,
  customers,
  equipment,
  equipmentCategories,
  equipmentDocuments,
  memberships,
  sites,
  users,
  workOrderEquipment,
  workOrders,
  zones,
} from "@/db/schema";
import { getVisibleSiteIds } from "@/server/auth/scope";
import type { Actor } from "@/server/auth/actor";
import { PERMISSIONS } from "@/lib/permissions";
import {
  ANOMALY_STATUS_LABELS,
  SEVERITY_LABELS,
  WORK_ORDER_STATUS_LABELS,
  labelFor,
} from "@/lib/labels";

export type CustomerDetail = {
  customer: {
    id: string;
    name: string;
    code: string;
    contactEmail: string | null;
    contactPhone: string | null;
    address: string | null;
    businessUnitId: string | null;
    businessUnitName: string | null;
  };
  sites: Array<{ id: string; name: string; code: string; city: string | null; equipmentCount: number }>;
  contacts: Array<{
    id: string;
    firstName: string;
    lastName: string;
    role: string | null;
    email: string | null;
    phone: string | null;
    siteName: string | null;
  }>;
};

export async function getCustomerDetail(
  actor: Actor,
  customerId: string,
): Promise<CustomerDetail | null> {
  const rows = await db
    .select({
      id: customers.id,
      name: customers.name,
      code: customers.code,
      contactEmail: customers.contactEmail,
      contactPhone: customers.contactPhone,
      address: customers.address,
      businessUnitId: customers.businessUnitId,
      businessUnitName: businessUnits.name,
    })
    .from(customers)
    .leftJoin(businessUnits, eq(customers.businessUnitId, businessUnits.id))
    .where(and(eq(customers.id, customerId), eq(customers.organizationId, actor.organizationId)))
    .limit(1);

  const customer = rows[0];
  if (!customer) return null;

  const readAll =
    actor.permissions.has(PERMISSIONS.WORK_ORDER_READ_ALL) ||
    actor.permissions.has(PERMISSIONS.ADMIN_MANAGE);
  const readBusinessUnitIds = [
    ...new Set(
      actor.grants
        .filter((grant) => grant.permissions.has(PERMISSIONS.WORK_ORDER_READ_BU))
        .map((grant) => grant.businessUnitId)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && scope.ids.length === 0 && !readAll && readBusinessUnitIds.length === 0) {
    return null;
  }

  const siteConditions: Array<SQL | undefined> = [eq(sites.customerId, customerId)];
  if (!scope.all && scope.ids.length > 0) siteConditions.push(inArray(sites.id, scope.ids));

  const [siteRows, contactRows] = await Promise.all([
    db
      .select({
        id: sites.id,
        name: sites.name,
        code: sites.code,
        city: sites.city,
        equipmentCount: sql<number>`(select count(*)::int from equipment e where e.site_id = ${sites.id} and e.archived_at is null)`,
      })
      .from(sites)
      .where(and(...siteConditions.filter((condition): condition is SQL => Boolean(condition))))
      .orderBy(sites.name),
    db
      .select({
        id: contacts.id,
        firstName: contacts.firstName,
        lastName: contacts.lastName,
        role: contacts.role,
        email: contacts.email,
        phone: contacts.phone,
        siteName: sites.name,
      })
      .from(contacts)
      .leftJoin(sites, eq(contacts.siteId, sites.id))
      .where(eq(contacts.customerId, customerId))
      .orderBy(contacts.lastName, contacts.firstName),
  ]);

  if (!scope.all && siteRows.length === 0 && !readAll) {
    const hasBusinessUnitAccess = customer.businessUnitId
      ? readBusinessUnitIds.includes(customer.businessUnitId)
      : false;
    if (!hasBusinessUnitAccess) return null;
  }

  return { customer, sites: siteRows, contacts: contactRows };
}

export type SiteDetail = {
  site: {
    id: string;
    name: string;
    code: string;
    address: string | null;
    postalCode: string | null;
    city: string | null;
    accessNotes: string | null;
    customerId: string;
    customerName: string;
    businessUnitId: string | null;
    businessUnitName: string | null;
  };
  buildings: Array<{
    id: string;
    name: string;
    code: string;
    levels: number | null;
    zones: Array<{ id: string; name: string; code: string; zoneType: string | null }>;
  }>;
  equipment: Array<{
    id: string;
    internalRef: string;
    categoryName: string;
    status: string;
    locationNote: string | null;
  }>;
  contacts: Array<{
    id: string;
    firstName: string;
    lastName: string;
    role: string | null;
    email: string | null;
    phone: string | null;
  }>;
};

export async function getSiteDetail(actor: Actor, siteId: string): Promise<SiteDetail | null> {
  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && !scope.ids.includes(siteId)) return null;

  const rows = await db
    .select({
      id: sites.id,
      name: sites.name,
      code: sites.code,
      address: sites.address,
      postalCode: sites.postalCode,
      city: sites.city,
      accessNotes: sites.accessNotes,
      customerId: sites.customerId,
      customerName: customers.name,
      businessUnitId: sites.businessUnitId,
      businessUnitName: businessUnits.name,
    })
    .from(sites)
    .innerJoin(customers, eq(sites.customerId, customers.id))
    .leftJoin(businessUnits, eq(sites.businessUnitId, businessUnits.id))
    .where(and(eq(sites.id, siteId), eq(sites.organizationId, actor.organizationId)))
    .limit(1);

  const site = rows[0];
  if (!site) return null;

  const [buildingRows, zoneRows, equipmentRows, contactRows] = await Promise.all([
    db
      .select({
        id: buildings.id,
        name: buildings.name,
        code: buildings.code,
        levels: buildings.levels,
      })
      .from(buildings)
      .where(eq(buildings.siteId, siteId))
      .orderBy(buildings.name),
    db
      .select({
        id: zones.id,
        buildingId: zones.buildingId,
        name: zones.name,
        code: zones.code,
        zoneType: zones.zoneType,
      })
      .from(zones)
      .innerJoin(buildings, eq(zones.buildingId, buildings.id))
      .where(eq(buildings.siteId, siteId))
      .orderBy(zones.name),
    db
      .select({
        id: equipment.id,
        internalRef: equipment.internalRef,
        categoryName: equipmentCategories.name,
        status: equipment.status,
        locationNote: equipment.locationNote,
      })
      .from(equipment)
      .innerJoin(equipmentCategories, eq(equipment.categoryId, equipmentCategories.id))
      .where(and(eq(equipment.siteId, siteId), eq(equipment.organizationId, actor.organizationId)))
      .orderBy(equipment.internalRef),
    db
      .select({
        id: contacts.id,
        firstName: contacts.firstName,
        lastName: contacts.lastName,
        role: contacts.role,
        email: contacts.email,
        phone: contacts.phone,
      })
      .from(contacts)
      .where(eq(contacts.siteId, siteId))
      .orderBy(contacts.lastName, contacts.firstName),
  ]);

  const zoneMap = new Map<string, typeof zoneRows>();
  for (const zone of zoneRows) {
    const list = zoneMap.get(zone.buildingId) ?? [];
    list.push(zone);
    zoneMap.set(zone.buildingId, list);
  }

  return {
    site,
    buildings: buildingRows.map((building) => ({
      ...building,
      zones: zoneMap.get(building.id) ?? [],
    })),
    equipment: equipmentRows,
    contacts: contactRows,
  };
}

export type EquipmentHistoryItem = {
  kind: "work-order" | "anomaly" | "document";
  id: string;
  title: string;
  subtitle: string;
  date: Date | string;
  href?: string;
  tone: "info" | "warning" | "danger" | "neutral";
};

export type EquipmentDetail = {
  equipment: {
    id: string;
    internalRef: string;
    serialNumber: string | null;
    brand: string | null;
    model: string | null;
    locationNote: string | null;
    installedAt: string | null;
    status: string;
    qrToken: string | null;
    siteId: string;
    siteName: string;
    customerId: string;
    customerName: string;
    buildingId: string | null;
    zoneId: string | null;
    categoryId: string;
    buildingName: string | null;
    zoneName: string | null;
    categoryName: string;
    categoryFamily: string;
  };
  documents: Array<{
    id: string;
    attachmentId: string;
    title: string;
    documentType: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    createdAt: Date;
  }>;
  history: EquipmentHistoryItem[];
};

export async function getEquipmentDetail(
  actor: Actor,
  equipmentId: string,
): Promise<EquipmentDetail | null> {
  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && scope.ids.length === 0) return null;

  const rows = await db
    .select({
      id: equipment.id,
      internalRef: equipment.internalRef,
      serialNumber: equipment.serialNumber,
      brand: equipment.brand,
      model: equipment.model,
      locationNote: equipment.locationNote,
      installedAt: equipment.installedAt,
      status: equipment.status,
      qrToken: equipment.qrToken,
      siteId: equipment.siteId,
      siteName: sites.name,
      customerId: customers.id,
      customerName: customers.name,
      buildingId: equipment.buildingId,
      zoneId: equipment.zoneId,
      categoryId: equipment.categoryId,
      buildingName: buildings.name,
      zoneName: zones.name,
      categoryName: equipmentCategories.name,
      categoryFamily: equipmentCategories.family,
    })
    .from(equipment)
    .innerJoin(sites, eq(equipment.siteId, sites.id))
    .innerJoin(customers, eq(sites.customerId, customers.id))
    .innerJoin(equipmentCategories, eq(equipment.categoryId, equipmentCategories.id))
    .leftJoin(buildings, eq(equipment.buildingId, buildings.id))
    .leftJoin(zones, eq(equipment.zoneId, zones.id))
    .where(and(eq(equipment.id, equipmentId), eq(equipment.organizationId, actor.organizationId)))
    .limit(1);

  const row = rows[0];
  if (!row) return null;
  if (!scope.all && !scope.ids.includes(row.siteId)) return null;

  const [documentRows, workOrderRows, anomalyRows] = await Promise.all([
    db
      .select({
        id: equipmentDocuments.id,
        attachmentId: attachments.id,
        title: equipmentDocuments.title,
        documentType: equipmentDocuments.documentType,
        fileName: attachments.fileName,
        mimeType: attachments.mimeType,
        sizeBytes: attachments.sizeBytes,
        createdAt: attachments.createdAt,
      })
      .from(equipmentDocuments)
      .innerJoin(attachments, eq(equipmentDocuments.attachmentId, attachments.id))
      .where(eq(equipmentDocuments.equipmentId, equipmentId))
      .orderBy(desc(attachments.createdAt)),
    db
      .select({
        id: workOrders.id,
        reference: workOrders.reference,
        title: workOrders.title,
        status: workOrders.status,
        scheduledDate: workOrders.scheduledDate,
        updatedAt: workOrders.updatedAt,
      })
      .from(workOrderEquipment)
      .innerJoin(workOrders, eq(workOrderEquipment.workOrderId, workOrders.id))
      .where(eq(workOrderEquipment.equipmentId, equipmentId))
      .orderBy(desc(workOrders.updatedAt)),
    db
      .select({
        id: anomalies.id,
        reference: anomalies.reference,
        title: anomalies.title,
        severity: anomalies.severity,
        status: anomalies.status,
        detectedAt: anomalies.detectedAt,
      })
      .from(anomalies)
      .where(eq(anomalies.equipmentId, equipmentId))
      .orderBy(desc(anomalies.detectedAt)),
  ]);

  const history: EquipmentHistoryItem[] = [
    ...workOrderRows.map((order) => ({
      kind: "work-order" as const,
      id: order.id,
      title: order.title,
      subtitle: `${order.reference} · ${labelFor(WORK_ORDER_STATUS_LABELS, order.status)}`,
      date: order.scheduledDate ?? order.updatedAt,
      href: `/work-orders/${order.id}`,
      tone: "info" as const,
    })),
    ...anomalyRows.map((anomaly) => ({
      kind: "anomaly" as const,
      id: anomaly.id,
      title: anomaly.title,
      subtitle: `${anomaly.reference} · ${labelFor(SEVERITY_LABELS, anomaly.severity)} · ${labelFor(ANOMALY_STATUS_LABELS, anomaly.status)}`,
      date: anomaly.detectedAt,
      tone: anomaly.severity === "critical" ? ("danger" as const) : ("warning" as const),
    })),
    ...documentRows.map((document) => ({
      kind: "document" as const,
      id: document.id,
      title: document.title,
      subtitle: document.fileName,
      date: document.createdAt,
      tone: "neutral" as const,
    })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return {
    equipment: row,
    documents: documentRows,
    history,
  };
}

export async function getBusinessUnitOptions(actor: Actor) {
  const readAll =
    actor.permissions.has(PERMISSIONS.WORK_ORDER_READ_ALL) ||
    actor.permissions.has(PERMISSIONS.ADMIN_MANAGE);
  const conditions: Array<SQL | undefined> = [eq(businessUnits.organizationId, actor.organizationId)];
  if (!readAll) {
    const ids = [
      ...new Set(
        actor.grants
          .filter((grant) => grant.permissions.has(PERMISSIONS.WORK_ORDER_READ_BU))
          .map((grant) => grant.businessUnitId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    if (ids.length === 0) return [];
    conditions.push(inArray(businessUnits.id, ids));
  }

  return db
    .select({ id: businessUnits.id, name: businessUnits.name, code: businessUnits.code })
    .from(businessUnits)
    .where(and(...conditions.filter((condition): condition is SQL => Boolean(condition))))
    .orderBy(businessUnits.name);
}

export async function getOrganizationUsers(actor: Actor) {
  return db
    .selectDistinct({ id: users.id, name: users.name, email: users.email, jobTitle: users.jobTitle })
    .from(users)
    .innerJoin(memberships, eq(memberships.userId, users.id))
    .where(and(eq(memberships.organizationId, actor.organizationId), eq(memberships.isActive, true)))
    .orderBy(users.name);
}

export async function getEquipmentOptionsForSite(actor: Actor, siteId: string) {
  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && !scope.ids.includes(siteId)) return [];
  return db
    .select({ id: equipment.id, internalRef: equipment.internalRef, categoryName: equipmentCategories.name })
    .from(equipment)
    .innerJoin(equipmentCategories, eq(equipment.categoryId, equipmentCategories.id))
    .where(and(eq(equipment.siteId, siteId), eq(equipment.organizationId, actor.organizationId)))
    .orderBy(equipment.internalRef);
}

export async function getCustomerOptions(actor: Actor) {
  const readAll =
    actor.permissions.has(PERMISSIONS.WORK_ORDER_READ_ALL) ||
    actor.permissions.has(PERMISSIONS.ADMIN_MANAGE);
  const conditions: Array<SQL | undefined> = [
    eq(customers.organizationId, actor.organizationId),
    sql`${customers.archivedAt} IS NULL`,
  ];

  if (!readAll) {
    const businessUnitIds = [
      ...new Set(
        actor.grants
          .filter((grant) => grant.permissions.has(PERMISSIONS.WORK_ORDER_READ_BU))
          .map((grant) => grant.businessUnitId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];

    if (businessUnitIds.length > 0) {
      conditions.push(inArray(customers.businessUnitId, businessUnitIds));
    } else {
      const scope = await getVisibleSiteIds(actor);
      if (!scope.all) {
        if (scope.ids.length === 0) return [];
        const siteRows = await db
          .selectDistinct({ customerId: sites.customerId })
          .from(sites)
          .where(inArray(sites.id, scope.ids));
        const customerIds = siteRows.map((row) => row.customerId);
        if (customerIds.length === 0) return [];
        conditions.push(inArray(customers.id, customerIds));
      }
    }
  }

  return db
    .select({ id: customers.id, name: customers.name, businessUnitId: customers.businessUnitId })
    .from(customers)
    .where(and(...conditions.filter((condition): condition is SQL => Boolean(condition))))
    .orderBy(customers.name);
}

export async function getBuildingAndZoneOptions(actor: Actor, siteId: string) {
  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && !scope.ids.includes(siteId)) return { buildings: [], zones: [] };

  const [buildingRows, zoneRows] = await Promise.all([
    db
      .select({ id: buildings.id, name: buildings.name })
      .from(buildings)
      .where(eq(buildings.siteId, siteId))
      .orderBy(buildings.name),
    db
      .select({ id: zones.id, name: zones.name, buildingId: zones.buildingId })
      .from(zones)
      .innerJoin(buildings, eq(zones.buildingId, buildings.id))
      .where(eq(buildings.siteId, siteId))
      .orderBy(zones.name),
  ]);

  return { buildings: buildingRows, zones: zoneRows };
}
