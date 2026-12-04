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
import { can, getActor } from "@/server/auth/actor";
import { getVisibleSiteIds } from "@/server/auth/scope";
import { requestMeta, writeAudit } from "@/server/audit";
import { readDocument } from "@/server/storage/local";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ attachmentId: string }> },
) {
  const actor = await getActor();
  if (!actor) return new Response("Authentification requise.", { status: 401 });

  const { attachmentId } = await context.params;
  const attachmentRows = await db
    .select({
      id: attachments.id,
      fileName: attachments.fileName,
      storageKey: attachments.storageKey,
      mimeType: attachments.mimeType,
      sizeBytes: attachments.sizeBytes,
    })
    .from(attachments)
    .where(and(eq(attachments.id, attachmentId), eq(attachments.organizationId, actor.organizationId)))
    .limit(1);

  const attachment = attachmentRows[0];
  if (!attachment) return new Response("Document introuvable.", { status: 404 });

  const equipmentLink = await db
    .select({ siteId: equipment.siteId })
    .from(equipmentDocuments)
    .innerJoin(equipment, eq(equipmentDocuments.equipmentId, equipment.id))
    .where(eq(equipmentDocuments.attachmentId, attachment.id))
    .limit(1);

  if (equipmentLink[0]) {
    const scope = await getVisibleSiteIds(actor);
    if (!scope.all && !scope.ids.includes(equipmentLink[0].siteId)) {
      return new Response("Document introuvable.", { status: 404 });
    }
  } else {
    const responseLink = await db
      .select({ siteId: workOrders.siteId })
      .from(checklistResponseAttachments)
      .innerJoin(checklistResponses, eq(checklistResponseAttachments.checklistResponseId, checklistResponses.id))
      .innerJoin(checklistItems, eq(checklistResponses.checklistItemId, checklistItems.id))
      .innerJoin(checklists, eq(checklistItems.checklistId, checklists.id))
      .innerJoin(workOrders, eq(checklists.workOrderId, workOrders.id))
      .where(eq(checklistResponseAttachments.attachmentId, attachment.id))
      .limit(1);

    if (responseLink[0]) {
      const scope = await getVisibleSiteIds(actor);
      if (!scope.all && !scope.ids.includes(responseLink[0].siteId)) {
        return new Response("Document introuvable.", { status: 404 });
      }
    } else {
      const anomalyLink = await db
        .select({ siteId: equipment.siteId })
        .from(anomalyAttachments)
        .innerJoin(anomalies, eq(anomalyAttachments.anomalyId, anomalies.id))
        .innerJoin(equipment, eq(anomalies.equipmentId, equipment.id))
        .where(eq(anomalyAttachments.attachmentId, attachment.id))
        .limit(1);

      if (anomalyLink[0]) {
        const scope = await getVisibleSiteIds(actor);
        if (!scope.all && !scope.ids.includes(anomalyLink[0].siteId)) {
          return new Response("Document introuvable.", { status: 404 });
        }
      } else {
        const correctiveLink = await db
          .select({ siteId: equipment.siteId })
          .from(correctiveActionAttachments)
          .innerJoin(correctiveActions, eq(correctiveActionAttachments.correctiveActionId, correctiveActions.id))
          .innerJoin(anomalies, eq(correctiveActions.anomalyId, anomalies.id))
          .innerJoin(equipment, eq(anomalies.equipmentId, equipment.id))
          .where(eq(correctiveActionAttachments.attachmentId, attachment.id))
          .limit(1);

        if (correctiveLink[0]) {
          const scope = await getVisibleSiteIds(actor);
          if (!scope.all && !scope.ids.includes(correctiveLink[0].siteId)) {
            return new Response("Document introuvable.", { status: 404 });
          }
        } else {
          const measurementLink = await db
            .select({ siteId: workOrders.siteId })
            .from(measurements)
            .innerJoin(workOrders, eq(measurements.workOrderId, workOrders.id))
            .where(eq(measurements.attachmentId, attachment.id))
            .limit(1);

          if (measurementLink[0]) {
            const scope = await getVisibleSiteIds(actor);
            if (!scope.all && !scope.ids.includes(measurementLink[0].siteId)) {
              return new Response("Document introuvable.", { status: 404 });
            }
          } else {
            const procedureLink = await db
              .select({ procedureId: procedures.id })
              .from(procedureDocuments)
              .innerJoin(procedureVersions, eq(procedureDocuments.procedureVersionId, procedureVersions.id))
              .innerJoin(procedures, eq(procedureVersions.procedureId, procedures.id))
              .where(
                and(
                  eq(procedureDocuments.attachmentId, attachment.id),
                  eq(procedures.organizationId, actor.organizationId),
                ),
              )
              .limit(1);

            if (!procedureLink[0] || !can(actor, PERMISSIONS.PROCEDURE_READ)) {
              return new Response("Document introuvable.", { status: 404 });
            }
          }
        }
      }
    }
  }

  let buffer: Buffer;
  try {
    buffer = await readDocument(attachment.storageKey);
  } catch {
    return new Response("Fichier indisponible.", { status: 404 });
  }

  const meta = await requestMeta();
  await writeAudit({
    organizationId: actor.organizationId,
    actorId: actor.userId,
    action: "download",
    entityType: "attachment",
    entityId: attachment.id,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  }).catch((error) => console.error("Audit téléchargement échoué", error));

  const fallbackName = attachment.fileName.replace(/[^\x20-\x7E]/g, "_").replace(/"/g, "_");
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": attachment.mimeType,
      "Content-Length": String(attachment.sizeBytes),
      "Content-Disposition": `attachment; filename="${fallbackName}"; filename*=UTF-8''${encodeURIComponent(attachment.fileName)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
