import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { attachments, equipment, equipmentDocuments } from "@/db/schema";
import { getActor } from "@/server/auth/actor";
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
  const rows = await db
    .select({
      id: attachments.id,
      fileName: attachments.fileName,
      storageKey: attachments.storageKey,
      mimeType: attachments.mimeType,
      sizeBytes: attachments.sizeBytes,
      organizationId: attachments.organizationId,
      siteId: equipment.siteId,
    })
    .from(attachments)
    .innerJoin(equipmentDocuments, eq(equipmentDocuments.attachmentId, attachments.id))
    .innerJoin(equipment, eq(equipmentDocuments.equipmentId, equipment.id))
    .where(and(eq(attachments.id, attachmentId), eq(attachments.organizationId, actor.organizationId)))
    .limit(1);

  const attachment = rows[0];
  if (!attachment) return new Response("Document introuvable.", { status: 404 });

  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && !scope.ids.includes(attachment.siteId)) {
    return new Response("Document introuvable.", { status: 404 });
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
