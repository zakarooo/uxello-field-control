import type { Metadata } from "next";
import Link from "next/link";
import { FileText, LockKeyhole } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  InlineNotice,
  PageHeader,
} from "@/components/ui";
import { formatDateTime } from "@/lib/labels";
import { PERMISSIONS } from "@/lib/permissions";
import { can, requireActor } from "@/server/auth/actor";
import { getReportList } from "@/server/services/reports";

export const metadata: Metadata = {
  title: "Rapports",
};

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const actor = await requireActor();
  if (!can(actor, PERMISSIONS.REPORT_READ)) {
    return (
      <Card>
        <CardContent>
          <p className="text-sm text-muted">
            Votre rôle ne permet pas de consulter les rapports d&apos;intervention.
          </p>
          <Link href="/dashboard" className="mt-3 inline-block text-sm font-bold text-brand-700 hover:underline">
            Retour au tableau de bord
          </Link>
        </CardContent>
      </Card>
    );
  }

  const reports = await getReportList(actor);
  const versionCount = reports.reduce((total, report) => total + report.versions.length, 0);

  return (
    <>
      <PageHeader
        eyebrow="Restitution"
        title="Rapports d'intervention"
        description="Rapports PDF générés depuis les interventions validées, versions archivées et téléchargement authentifié."
        actions={
          <div className="flex items-center gap-2">
            <Badge tone="neutral">{reports.length} rapport(s)</Badge>
            <Badge tone="info">{versionCount} version(s)</Badge>
          </div>
        }
      />

      <div className="mb-4">
        <InlineNotice tone="info" title="Génération depuis une intervention validée">
          Ouvrez une intervention au statut « validée » puis utilisez le bouton « Générer le rapport
          PDF » dans la section Validation et restitution. Chaque génération crée une version
          archivée immuable.
        </InlineNotice>
      </div>

      {reports.length === 0 ? (
        <Card>
          <CardContent>
            <EmptyState
              icon={<FileText className="size-5" aria-hidden="true" />}
              title="Aucun rapport généré"
              description="Les rapports apparaîtront ici après validation et génération depuis une intervention."
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {reports.map((report) => (
            <Card key={report.id}>
              <CardHeader>
                <CardTitle description={`${report.customerName} · ${report.siteName}`}>
                  {report.reportNumber}
                </CardTitle>
                <Badge tone={report.status === "archived" ? "success" : "neutral"}>
                  {report.status === "archived" ? "Archivé" : report.status}
                </Badge>
              </CardHeader>
              <CardContent className="pt-3">
                <p className="text-sm font-semibold text-navy-950">{report.workOrderTitle}</p>
                <p className="mt-0.5 text-xs text-muted">
                  <Link href={`/work-orders/${report.workOrderId}`} className="text-brand-700 hover:underline">
                    {report.workOrderReference}
                  </Link>
                  {" · "}
                  version courante v{report.currentVersion}
                  {report.archivedAt ? ` · archivé le ${formatDateTime(report.archivedAt)}` : ""}
                </p>

                <ul className="mt-3 divide-y divide-line">
                  {report.versions.map((version) => (
                    <li key={version.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <div>
                        <p className="text-xs font-semibold text-navy-900">
                          Version {version.versionNumber}
                          {version.isArchived ? " · archivée" : ""}
                        </p>
                        <p className="text-[10px] text-muted">
                          {formatDateTime(version.generatedAt)}
                          {version.generatedByName ? ` · ${version.generatedByName}` : ""}
                        </p>
                        <p className="break-all font-mono text-[9px] text-muted">
                          SHA-256 {version.sha256.slice(0, 24)}…
                        </p>
                      </div>
                      <a
                        href={`/api/reports/${version.id}`}
                        className="text-xs font-bold text-brand-700 hover:underline"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Télécharger le PDF
                      </a>
                    </li>
                  ))}
                </ul>

                <p className="mt-3 flex items-start gap-1.5 text-[10px] leading-4 text-muted">
                  <LockKeyhole className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                  Stockage privé, empreinte SHA-256, version immuable et accès soumis au périmètre.
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
