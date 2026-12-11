import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  anomalies,
  anomalyAttachments,
  attachments,
  checklistItems,
  checklistResponseAttachments,
  checklistResponses,
  checklists,
  correctiveActionAttachments,
  correctiveActions,
  equipment,
  equipmentDocuments,
  measurements,
  procedureDocuments,
  procedureVersions,
  procedures,
  workOrders,
} from "@/db/schema";
import { PERMISSIONS } from "@/lib/permissions";
import { can, canAny, type Actor } from "@/server/auth/actor";
import { canAccessWorkOrder, getVisibleSiteIds } from "@/server/auth/scope";

export type AuthorizedAttachment = {
  id: string;
  fileName: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
};

export type DocumentAccess =
  | { ok: true; attachment: AuthorizedAttachment }
  | { ok: false; status: 401 | 404 };

const EXECUTION_READ_PERMISSIONS = [
  PERMISSIONS.WORK_ORDER_EXECUTE,
  PERMISSIONS.WORK_ORDER_MANAGE,
  PERMISSIONS.VALIDATION_PERFORM,
  PERMISSIONS.ANOMALY_READ,
] as const;

async function siteAllowed(actor: Actor, siteId: string): Promise<boolean> {
  const scope = await getVisibleSiteIds(actor);
  return scope.all || scope.ids.includes(siteId);
}

export async function getAuthorizedAttachment(
  actor: Actor | null,
  attachmentId: string,
): Promise<DocumentAccess> {
  if (!actor) return { ok: false, status: 401 };

  const attachmentRows = await db
    .select({
      id: attachments.id,
      fileName: attachments.fileName,
      storageKey: attachments.storageKey,
      mimeType: attachments.mimeType,
      sizeBytes: attachments.sizeBytes,
    })
    .from(attachments)
    .where(
      and(
        eq(attachments.id, attachmentId),
        eq(attachments.organizationId, actor.organizationId),
      ),
    )
    .limit(1);

  const attachment = attachmentRows[0];
  if (!attachment) return { ok: false, status: 404 };

  const equipmentLink = await db
    .select({ siteId: equipment.siteId })
    .from(equipmentDocuments)
    .innerJoin(equipment, eq(equipmentDocuments.equipmentId, equipment.id))
    .where(
      and(
        eq(equipmentDocuments.attachmentId, attachment.id),
        eq(equipment.organizationId, actor.organizationId),
      ),
    )
    .limit(1);

  if (equipmentLink[0]) {
    if (!can(actor, PERMISSIONS.EQUIPMENT_READ)) return { ok: false, status: 404 };
    if (!(await siteAllowed(actor, equipmentLink[0].siteId))) {
      return { ok: false, status: 404 };
    }
    return { ok: true, attachment };
  }

  const responseLink = await db
    .select({ workOrderId: workOrders.id, siteId: workOrders.siteId })
    .from(checklistResponseAttachments)
    .innerJoin(
      checklistResponses,
      eq(checklistResponseAttachments.checklistResponseId, checklistResponses.id),
    )
    .innerJoin(checklistItems, eq(checklistResponses.checklistItemId, checklistItems.id))
    .innerJoin(checklists, eq(checklistItems.checklistId, checklists.id))
    .innerJoin(workOrders, eq(checklists.workOrderId, workOrders.id))
    .where(
      and(
        eq(checklistResponseAttachments.attachmentId, attachment.id),
        eq(workOrders.organizationId, actor.organizationId),
      ),
    )
    .limit(1);

  if (responseLink[0]) {
    if (!canAny(actor, EXECUTION_READ_PERMISSIONS)) return { ok: false, status: 404 };
    if (!(await canAccessWorkOrder(actor, responseLink[0].workOrderId))) {
      return { ok: false, status: 404 };
    }
    return { ok: true, attachment };
  }

  const anomalyLink = await db
    .select({
      workOrderId: anomalies.workOrderId,
      siteId: equipment.siteId,
    })
    .from(anomalyAttachments)
    .innerJoin(anomalies, eq(anomalyAttachments.anomalyId, anomalies.id))
    .innerJoin(equipment, eq(anomalies.equipmentId, equipment.id))
    .where(
      and(
        eq(anomalyAttachments.attachmentId, attachment.id),
        eq(anomalies.organizationId, actor.organizationId),
      ),
    )
    .limit(1);

  if (anomalyLink[0]) {
    if (!can(actor, PERMISSIONS.ANOMALY_READ)) return { ok: false, status: 404 };
    if (anomalyLink[0].workOrderId) {
      if (!(await canAccessWorkOrder(actor, anomalyLink[0].workOrderId))) {
        return { ok: false, status: 404 };
      }
    } else if (!(await siteAllowed(actor, anomalyLink[0].siteId))) {
      return { ok: false, status: 404 };
    }
    return { ok: true, attachment };
  }

  const correctiveLink = await db
    .select({
      workOrderId: anomalies.workOrderId,
      siteId: equipment.siteId,
    })
    .from(correctiveActionAttachments)
    .innerJoin(
      correctiveActions,
      eq(correctiveActionAttachments.correctiveActionId, correctiveActions.id),
    )
    .innerJoin(anomalies, eq(correctiveActions.anomalyId, anomalies.id))
    .innerJoin(equipment, eq(anomalies.equipmentId, equipment.id))
    .where(
      and(
        eq(correctiveActionAttachments.attachmentId, attachment.id),
        eq(anomalies.organizationId, actor.organizationId),
      ),
    )
    .limit(1);

  if (correctiveLink[0]) {
    if (!can(actor, PERMISSIONS.ANOMALY_READ)) return { ok: false, status: 404 };
    if (correctiveLink[0].workOrderId) {
      if (!(await canAccessWorkOrder(actor, correctiveLink[0].workOrderId))) {
        return { ok: false, status: 404 };
      }
    } else if (!(await siteAllowed(actor, correctiveLink[0].siteId))) {
      return { ok: false, status: 404 };
    }
    return { ok: true, attachment };
  }

  const measurementLink = await db
    .select({ workOrderId: workOrders.id })
    .from(measurements)
    .innerJoin(workOrders, eq(measurements.workOrderId, workOrders.id))
    .where(
      and(
        eq(measurements.attachmentId, attachment.id),
        eq(workOrders.organizationId, actor.organizationId),
      ),
    )
    .limit(1);

  if (measurementLink[0]) {
    if (!canAny(actor, EXECUTION_READ_PERMISSIONS)) return { ok: false, status: 404 };
    if (!(await canAccessWorkOrder(actor, measurementLink[0].workOrderId))) {
      return { ok: false, status: 404 };
    }
    return { ok: true, attachment };
  }

  const procedureLink = await db
    .select({ procedureId: procedures.id })
    .from(procedureDocuments)
    .innerJoin(
      procedureVersions,
      eq(procedureDocuments.procedureVersionId, procedureVersions.id),
    )
    .innerJoin(procedures, eq(procedureVersions.procedureId, procedures.id))
    .where(
      and(
        eq(procedureDocuments.attachmentId, attachment.id),
        eq(procedures.organizationId, actor.organizationId),
      ),
    )
    .limit(1);

  if (procedureLink[0]) {
    if (!can(actor, PERMISSIONS.PROCEDURE_READ)) return { ok: false, status: 404 };
    return { ok: true, attachment };
  }

  return { ok: false, status: 404 };
}
