import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { toDataURL } from "qrcode";
import {
  ArrowDownToLine,
  Boxes,
  CalendarDays,
  FileText,
  History,
  MapPin,
  QrCode,
  TriangleAlert,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DefinitionItem,
  EmptyState,
  LinkButton,
  PageHeader,
  StatusBadge,
} from "@/components/ui";
import { FormError, SuccessNotice } from "@/components/form-fields";
import { env } from "@/lib/env";
import { formatDate, formatDateTime, formatFileSize } from "@/lib/labels";
import { PERMISSIONS } from "@/lib/permissions";
import { uploadEquipmentDocumentAction } from "@/server/actions/catalog";
import { can, requireActor, requirePermission } from "@/server/auth/actor";
import { getEquipmentDetail } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Fiche équipement" };

export const dynamic = "force-dynamic";

const documentTypes = [
  { value: "plan", label: "Plan" },
  { value: "fiche_technique", label: "Fiche technique" },
  { value: "procedure", label: "Procédure" },
  { value: "photo", label: "Photo" },
  { value: "autre", label: "Autre" },
];

export default async function EquipmentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.EQUIPMENT_READ);
  const { id } = await params;
  const detail = await getEquipmentDetail(actor, id);
  if (!detail) notFound();
  const query = await searchParams;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const uploaded = query.upload === "ok";
  const canManage = can(actor, PERMISSIONS.EQUIPMENT_MANAGE);

  const qrDataUrl = detail.equipment.qrToken
    ? await toDataURL(`${env.BETTER_AUTH_URL}/e/${detail.equipment.qrToken}`, {
        width: 240,
        margin: 1,
        errorCorrectionLevel: "M",
        color: { dark: "#0a2344", light: "#ffffff" },
      })
    : null;

  return (
    <>
      <PageHeader
        eyebrow={detail.equipment.internalRef}
        title={`${detail.equipment.categoryName} · ${detail.equipment.brand ?? "Marque non renseignée"}`}
        description={`${detail.equipment.customerName} · ${detail.equipment.siteName}`}
        actions={
          <>
            <StatusBadge kind="equipment" value={detail.equipment.status} />
            {canManage ? <LinkButton href={`/equipment/${detail.equipment.id}/edit`}>Modifier</LinkButton> : null}
          </>
        }
      />

      <FormError message={error} />
      <SuccessNotice message={uploaded ? "Document enregistré dans le stockage privé." : null} />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,1fr)]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle description="Identification et localisation de l'équipement.">Informations</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <DefinitionItem label="Référence interne">{detail.equipment.internalRef}</DefinitionItem>
                <DefinitionItem label="N° de série">{detail.equipment.serialNumber ?? "—"}</DefinitionItem>
                <DefinitionItem label="Marque / modèle">
                  {[detail.equipment.brand, detail.equipment.model].filter(Boolean).join(" · ") || "—"}
                </DefinitionItem>
                <DefinitionItem label="Famille">
                  {detail.equipment.categoryFamily}
                  <span className="block text-xs text-muted">{detail.equipment.categoryName}</span>
                </DefinitionItem>
                <DefinitionItem label="Client">
                  <Link href={`/clients/${detail.equipment.customerId}`} className="text-brand-700 hover:underline">
                    {detail.equipment.customerName}
                  </Link>
                </DefinitionItem>
                <DefinitionItem label="Site">
                  <Link href={`/sites/${detail.equipment.siteId}`} className="text-brand-700 hover:underline">
                    {detail.equipment.siteName}
                  </Link>
                </DefinitionItem>
                <DefinitionItem label="Bâtiment / zone">
                  {[detail.equipment.buildingName, detail.equipment.zoneName].filter(Boolean).join(" · ") || "—"}
                </DefinitionItem>
                <DefinitionItem label="Installation">{formatDate(detail.equipment.installedAt)}</DefinitionItem>
                <DefinitionItem label="Localisation">
                  <span className="inline-flex items-start gap-1.5">
                    <MapPin className="mt-0.5 size-3.5 shrink-0 text-brand-600" aria-hidden="true" />
                    {detail.equipment.locationNote ?? "—"}
                  </span>
                </DefinitionItem>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle description="Documents privés rattachés à l'équipement.">Documents</CardTitle>
              <Badge tone="neutral">{detail.documents.length}</Badge>
            </CardHeader>
            <CardContent className="pt-3">
              {detail.documents.length === 0 ? (
                <EmptyState title="Aucun document" icon={<FileText className="size-5" />} />
              ) : (
                <ul className="divide-y divide-line">
                  {detail.documents.map((document) => (
                    <li key={document.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-navy-950">{document.title}</p>
                        <p className="mt-0.5 text-xs text-muted">
                          {document.fileName} · {formatFileSize(document.sizeBytes)} · {formatDateTime(document.createdAt)}
                        </p>
                      </div>
                      <a
                        href={`/api/documents/${document.attachmentId}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-xs font-semibold text-navy-900 hover:bg-navy-50"
                      >
                        <ArrowDownToLine className="size-3.5" aria-hidden="true" />
                        Télécharger
                      </a>
                    </li>
                  ))}
                </ul>
              )}

              {canManage ? (
                <details className="mt-4 rounded-lg border border-line bg-navy-50/40 p-3">
                  <summary className="cursor-pointer text-xs font-bold text-navy-900">
                    Ajouter un document privé
                  </summary>
                  <form action={uploadEquipmentDocumentAction} className="mt-3 space-y-2">
                    <input type="hidden" name="equipmentId" value={detail.equipment.id} />
                    <input name="title" required placeholder="Titre du document *" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
                    <select name="documentType" required className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm">
                      {documentTypes.map((type) => (
                        <option key={type.value} value={type.value}>{type.label}</option>
                      ))}
                    </select>
                    <input
                      name="file"
                      type="file"
                      required
                      accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,application/pdf,image/jpeg,image/png,image/webp,text/plain"
                      className="block w-full rounded-lg border border-line bg-white px-3 py-2 text-xs text-muted file:mr-3 file:rounded-md file:border-0 file:bg-navy-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
                    />
                    <p className="text-[10px] text-muted">PDF, JPEG, PNG, WebP ou TXT · 10 Mo maximum.</p>
                    <Button type="submit" size="sm">Téléverser</Button>
                  </form>
                </details>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle description="Interventions, anomalies et documents associés.">Historique de l&apos;équipement</CardTitle>
              <History className="size-4 text-navy-500" aria-hidden="true" />
            </CardHeader>
            <CardContent className="pt-3">
              {detail.history.length === 0 ? (
                <EmptyState title="Aucun événement" description="L'historique se remplira avec les interventions et anomalies." />
              ) : (
                <ol className="relative space-y-4 border-l border-line pl-4">
                  {detail.history.map((item) => (
                    <li key={`${item.kind}-${item.id}`} className="relative">
                      <span className="absolute -left-[21px] top-1 flex size-3 items-center justify-center rounded-full border-2 border-white bg-brand-500" />
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          {item.href ? (
                            <Link href={item.href} className="text-sm font-semibold text-navy-950 hover:underline">
                              {item.title}
                            </Link>
                          ) : (
                            <p className="text-sm font-semibold text-navy-950">{item.title}</p>
                          )}
                          <p className="mt-0.5 text-xs text-muted">{item.subtitle}</p>
                        </div>
                        <div className="text-right">
                          <Badge tone={item.tone === "danger" ? "danger" : item.tone === "warning" ? "warning" : item.kind === "document" ? "neutral" : "info"}>
                            {item.kind === "work-order" ? "Intervention" : item.kind === "anomaly" ? "Anomalie" : "Document"}
                          </Badge>
                          <p className="mt-1 text-[10px] text-muted">{formatDate(item.date)}</p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle description="QR code opaque, à scanner après connexion.">QR code équipement</CardTitle>
              <QrCode className="size-4 text-navy-500" aria-hidden="true" />
            </CardHeader>
            <CardContent className="flex flex-col items-center">
              {qrDataUrl ? (
                <>
                  <Image
                    src={qrDataUrl}
                    alt={`QR code de l'équipement ${detail.equipment.internalRef}`}
                    width={192}
                    height={192}
                    unoptimized
                    className="size-48 rounded-lg border border-line bg-white p-2"
                  />
                  <a
                    href={qrDataUrl}
                    download={`qr-${detail.equipment.internalRef}.png`}
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:underline"
                  >
                    <ArrowDownToLine className="size-3.5" aria-hidden="true" />
                    Télécharger le QR code
                  </a>
                  <p className="mt-3 break-all text-center font-mono text-[10px] text-muted">
                    {env.BETTER_AUTH_URL}/e/{detail.equipment.qrToken}
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted">QR code non généré.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle description="Raccourcis et informations.">Repères</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-muted">
              <p className="flex items-center gap-1.5">
                <Boxes className="size-3.5 text-brand-600" aria-hidden="true" />
                {detail.equipment.categoryName}
              </p>
              <p className="flex items-center gap-1.5">
                <CalendarDays className="size-3.5 text-brand-600" aria-hidden="true" />
                Installé le {formatDate(detail.equipment.installedAt)}
              </p>
              <p className="flex items-center gap-1.5">
                <TriangleAlert className="size-3.5 text-warning-600" aria-hidden="true" />
                Les documents sont stockés hors du dossier public et téléchargés après contrôle d&apos;accès.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
