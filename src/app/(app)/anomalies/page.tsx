import type { Metadata } from "next";
import Link from "next/link";
import { Flame, ShieldAlert, TriangleAlert } from "lucide-react";
import { ListFilterBar } from "@/components/list-filter-bar";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  InlineNotice,
  LinkButton,
  PageHeader,
  StatusBadge,
} from "@/components/ui";
import { parseListFilters } from "@/lib/filters";
import {
  ANOMALY_STATUS_LABELS,
  SEVERITY_LABELS,
  formatDate,
  formatDateTime,
} from "@/lib/labels";
import { PERMISSIONS } from "@/lib/permissions";
import { can, requireActor, requirePermission } from "@/server/auth/actor";
import { getAnomalyList, getSiteOptions } from "@/server/services/portfolio";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Anomalies",
};

export const dynamic = "force-dynamic";

export default async function AnomaliesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.ANOMALY_READ);
  const filters = parseListFilters(await searchParams);
  const [anomalies, sites] = await Promise.all([
    getAnomalyList(actor, filters),
    getSiteOptions(actor),
  ]);

  const critical = anomalies.filter((anomaly) => anomaly.severity === "critical").length;
  const open = anomalies.filter((anomaly) =>
    ["open", "acknowledged", "action_planned", "in_progress"].includes(anomaly.status),
  ).length;

  const severityOptions = [
    { value: "", label: "Toutes les gravités" },
    ...Object.entries(SEVERITY_LABELS).map(([value, label]) => ({ value, label })),
  ];
  const statusOptions = [
    { value: "", label: "Tous les statuts" },
    ...Object.entries(ANOMALY_STATUS_LABELS).map(([value, label]) => ({ value, label })),
  ];

  return (
    <>
      <PageHeader
        eyebrow="Qualité et sécurité"
        title="Anomalies"
        description="Registre des anomalies détectées dans votre périmètre. Une anomalie critique exige une résolution prouvée et validée."
        actions={
          <>
            <Badge tone="neutral">{anomalies.length} anomalie(s)</Badge>
            {can(actor, PERMISSIONS.ANOMALY_CREATE) || can(actor, PERMISSIONS.ANOMALY_MANAGE) ? (
              <LinkButton href="/anomalies/new">Nouvelle anomalie</LinkButton>
            ) : null}
            {can(actor, PERMISSIONS.ANOMALY_MANAGE) ? (
              <LinkButton href="/anomalies/rules" variant="secondary">
                Matrice de gravité
              </LinkButton>
            ) : null}
          </>
        }
      />

      <div className="mb-6">
        <InlineNotice tone="warning" title="Règle de gestion appliquée">
          La clôture d&apos;une intervention ne clôture jamais automatiquement ses anomalies. Une
          anomalie critique ne peut être considérée comme résolue sans validateur, preuve et date de
          résolution.
        </InlineNotice>
      </div>

      <ListFilterBar
        action="/anomalies"
        searchValue={filters.q ?? undefined}
        searchPlaceholder="Référence, description, équipement ou site…"
        resetHref="/anomalies"
        fields={[
          {
            name: "severity",
            label: "Gravité",
            value: filters.severity ?? "",
            options: severityOptions,
          },
          {
            name: "status",
            label: "Statut",
            value: filters.status ?? "",
            options: statusOptions,
          },
          {
            name: "site",
            label: "Site",
            value: filters.siteId ?? "",
            options: [
              { value: "", label: "Tous les sites" },
              ...sites.map((site) => ({
                value: site.id,
                label: `${site.customerName} — ${site.name}`,
              })),
            ],
          },
        ]}
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Total listé</p>
              <p className="mt-1 text-2xl font-bold text-navy-950">{anomalies.length}</p>
            </div>
            <TriangleAlert className="size-5 text-warning-600" aria-hidden="true" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Encore ouvertes</p>
              <p className="mt-1 text-2xl font-bold text-navy-950">{open}</p>
            </div>
            <ShieldAlert className="size-5 text-brand-600" aria-hidden="true" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Critiques</p>
              <p className="mt-1 text-2xl font-bold text-danger-600">{critical}</p>
            </div>
            <Flame className="size-5 text-danger-500" aria-hidden="true" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle description="Les anomalies critiques sont mises en évidence.">
            Registre des anomalies
          </CardTitle>
        </CardHeader>
        <CardContent className="px-0 pb-0 pt-2">
          {anomalies.length === 0 ? (
            <EmptyState
              title="Aucune anomalie"
              description="Aucune anomalie ne correspond aux filtres ou à votre périmètre."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead>
                  <tr className="border-y border-line bg-navy-50/60 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                    <th scope="col" className="px-5 py-2.5">Référence</th>
                    <th scope="col" className="px-5 py-2.5">Anomalie</th>
                    <th scope="col" className="px-5 py-2.5">Équipement</th>
                    <th scope="col" className="px-5 py-2.5">Site</th>
                    <th scope="col" className="px-5 py-2.5">Gravité</th>
                    <th scope="col" className="px-5 py-2.5">Statut</th>
                    <th scope="col" className="px-5 py-2.5">Détectée</th>
                    <th scope="col" className="px-5 py-2.5">Échéance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {anomalies.map((anomaly) => (
                    <tr
                      key={anomaly.id}
                      className={cn(
                        "transition hover:bg-navy-50/40",
                        anomaly.severity === "critical" && "bg-danger-50/40",
                      )}
                    >
                      <td className="whitespace-nowrap px-5 py-3">
                        <Link href={`/anomalies/${anomaly.id}`} className="font-mono text-xs font-bold text-brand-700 hover:underline">
                          {anomaly.reference}
                        </Link>
                      </td>
                      <td className="px-5 py-3">
                        <Link href={`/anomalies/${anomaly.id}`} className="font-semibold text-navy-950 hover:underline">
                          {anomaly.title}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-[11px] text-muted">
                        {anomaly.equipmentRef}
                      </td>
                      <td className="px-5 py-3">
                        <p className="text-xs font-medium text-navy-900">{anomaly.siteName}</p>
                        <p className="mt-0.5 text-[10px] text-muted">{anomaly.customerName}</p>
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge kind="severity" value={anomaly.severity} />
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge kind="anomaly" value={anomaly.status} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-muted">
                        {formatDateTime(anomaly.detectedAt)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-muted">
                        {formatDate(anomaly.dueDate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
