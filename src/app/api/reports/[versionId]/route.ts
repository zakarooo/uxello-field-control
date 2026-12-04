import { PERMISSIONS } from "@/lib/permissions";
import { can, getActor } from "@/server/auth/actor";
import { requestMeta, writeAudit } from "@/server/audit";
import { getReportDownload } from "@/server/services/reports";
import { readDocument } from "@/server/storage/local";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ versionId: string }> },
) {
  const actor = await getActor();
  if (!actor || !can(actor, PERMISSIONS.REPORT_READ)) {
    return new Response("Rapport introuvable.", { status: 404 });
  }

  const { versionId } = await params;
  const report = await getReportDownload(actor, versionId);
  if (!report) return new Response("Rapport introuvable.", { status: 404 });

  let buffer: Buffer;
  try {
    buffer = await readDocument(report.storageKey);
  } catch {
    return new Response("Rapport introuvable.", { status: 404 });
  }

  const meta = await requestMeta();
  await writeAudit({
    organizationId: actor.organizationId,
    actorId: actor.userId,
    action: "download",
    entityType: "report_version",
    entityId: versionId,
    after: {
      reportNumber: report.reportNumber,
      versionNumber: report.versionNumber,
      sha256: report.sha256,
    },
    ...meta,
  });

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${report.reportNumber}-v${report.versionNumber}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
