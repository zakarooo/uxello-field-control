import { getActor } from "@/server/auth/actor";
import { requestMeta, writeAudit } from "@/server/audit";
import { getAuthorizedAttachment } from "@/server/services/documents";
import { readDocument } from "@/server/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ attachmentId: string }> },
) {
  const actor = await getActor();
  if (!actor) return new Response("Authentification requise.", { status: 401 });
  const { attachmentId } = await context.params;
  const access = await getAuthorizedAttachment(actor, attachmentId);
  if (!access.ok) {
    return new Response("Document introuvable.", { status: 404 });
  }

  const { attachment } = access;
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
  });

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
