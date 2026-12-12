import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  BadgeCheck,
  CalendarClock,
  ClipboardList,
  Clock3,
  Flame,
  Gauge,
  TimerOff,
  TriangleAlert,
} from "lucide-react";
import { DashboardFilters } from "@/components/dashboard/dashboard-filters";
import { ActivityChart, SeverityChart } from "@/components/dashboard/charts";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  InlineNotice,
  KpiCard,
  LinkButton,
  PageHeader,
  ProgressBar,
  StatusBadge,
} from "@/components/ui";
import { parseDashboardFilters } from "@/lib/filters";
import { PERMISSIONS } from "@/lib/permissions";
import {
  WORK_ORDER_TYPE_LABELS,
  formatDate,
  formatPercent,
  formatShortDate,
  labelFor,
} from "@/lib/labels";
import { requireActor, requirePermission } from "@/server/auth/actor";
import { getDashboardData } from "@/server/services/dashboard";

export const metadata: Metadata = {
  title: "Tableau de bord",
};

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.DASHBOARD_READ);
  const filters = parseDashboardFilters(await searchParams);
  const data = await getDashboardData(actor, filters);
  const { kpis } = data;

  return (
    <>
      <PageHeader
        eyebrow="Pilotage"
        title="Tableau de bord"
        description={`Vue d'ensemble des interventions, anomalies et actions correctives. ${data.periodLabel}. Périmètre : ${
          data.scope.all ? "tous les sites de l'organisation" : `${data.scope.ids.length} site(s) autorisé(s)`
        }.`}
        actions={
          <>
            <LinkButton href="/work-orders" variant="secondary">
              Voir les interventions
            </LinkButton>
            <LinkButton href="/anomalies">Anomalies</LinkButton>
          </>
        }
      />

      <DashboardFilters filters={filters} options={data.filterOptions} />

      {kpis.criticalAnomalies > 0 ? (
        <div className="mb-6">
          <InlineNotice tone="danger" title={`${kpis.criticalAnomalies} anomalie(s) critique(s) ouverte(s)`}>
            Une anomalie critique ne peut pas être clôturée par la simple fermeture d&apos;une
            intervention. Une résolution explicite, une preuve et une validation sont requises.{" "}
            <Link href="/anomalies?severity=critical" className="font-bold underline">
              Consulter les anomalies critiques
            </Link>
          </InlineNotice>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Interventions"
          value={kpis.total}
          hint={data.periodLabel}
          icon={<ClipboardList className="size-4" aria-hidden="true" />}
          tone="neutral"
          href="/work-orders"
        />
        <KpiCard
          label="Planifiées / affectées"
          value={kpis.planned}
          hint="À préparer ou à démarrer"
          icon={<CalendarClock className="size-4" aria-hidden="true" />}
          tone="info"
          href="/work-orders?status=planned"
        />
        <KpiCard
          label="En cours"
          value={kpis.inProgress}
          hint="Interventions démarrées"
          icon={<Activity className="size-4" aria-hidden="true" />}
          tone="warning"
          href="/work-orders?status=in_progress"
        />
        <KpiCard
          label="En attente de validation"
          value={kpis.pendingValidation}
          hint="Contrôles à vérifier"
          icon={<BadgeCheck className="size-4" aria-hidden="true" />}
          tone="purple"
          href="/work-orders?status=pending_validation"
        />
        <KpiCard
          label="Taux de réalisation"
          value={formatPercent(kpis.completionRate)}
          hint="Interventions validées ou clôturées, hors annulées"
          icon={<Gauge className="size-4" aria-hidden="true" />}
          tone="success"
        />
        <KpiCard
          label="Anomalies ouvertes"
          value={kpis.openAnomalies}
          hint="Ouvertes, prises en compte ou en cours"
          icon={<TriangleAlert className="size-4" aria-hidden="true" />}
          tone="warning"
          href="/anomalies"
        />
        <KpiCard
          label="Anomalies critiques"
          value={kpis.criticalAnomalies}
          hint="Nécessitent une résolution validée"
          icon={<Flame className="size-4" aria-hidden="true" />}
          tone="danger"
          href="/anomalies?severity=critical"
        />
        <KpiCard
          label="Actions correctives en retard"
          value={kpis.overdueActions}
          hint="Échéance dépassée, action non terminée"
          icon={<TimerOff className="size-4" aria-hidden="true" />}
          tone={kpis.overdueActions > 0 ? "danger" : "neutral"}
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle description="Dernières interventions mises à jour dans le périmètre autorisé.">
                Activité récente
              </CardTitle>
              <Link href="/work-orders" className="text-xs font-bold text-brand-700 hover:underline">
                Tout voir
              </Link>
            </CardHeader>
            <CardContent className="px-0 pb-0 pt-2">
              {data.recentWorkOrders.length === 0 ? (
                <EmptyState
                  title="Aucune intervention récente"
                  description="Aucune intervention ne correspond aux filtres sélectionnés."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead>
                      <tr className="border-y border-line bg-navy-50/60 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                        <th scope="col" className="px-5 py-2.5">Référence</th>
                        <th scope="col" className="px-5 py-2.5">Intervention</th>
                        <th scope="col" className="px-5 py-2.5">Type</th>
                        <th scope="col" className="px-5 py-2.5">Statut</th>
                        <th scope="col" className="px-5 py-2.5">Priorité</th>
                        <th scope="col" className="px-5 py-2.5">Prévue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {data.recentWorkOrders.map((order) => (
                        <tr key={order.id} className="transition hover:bg-navy-50/40">
                          <td className="whitespace-nowrap px-5 py-3">
                            <Link
                              href={`/work-orders/${order.id}`}
                              className="font-mono text-xs font-bold text-brand-700 hover:underline"
                            >
                              {order.reference}
                            </Link>
                          </td>
                          <td className="px-5 py-3">
                            <Link href={`/work-orders/${order.id}`} className="font-semibold text-navy-950 hover:underline">
                              {order.title}
                            </Link>
                            <p className="mt-0.5 max-w-xs truncate text-xs text-muted">
                              {order.customerName} · {order.siteName}
                            </p>
                          </td>
                          <td className="px-5 py-3 text-xs text-muted">
                            {labelFor(WORK_ORDER_TYPE_LABELS, order.type)}
                          </td>
                          <td className="px-5 py-3">
                            <StatusBadge kind="work-order" value={order.status} />
                          </td>
                          <td className="px-5 py-3">
                            <StatusBadge kind="priority" value={order.priority} />
                          </td>
                          <td className="whitespace-nowrap px-5 py-3 text-xs text-muted">
                            {formatDate(order.scheduledDate)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <ActivityChart data={data.activityCounts} />
        </div>

        <div className="space-y-4">
          <SeverityChart data={data.anomaliesBySeverity} />

          <Card>
            <CardHeader>
              <CardTitle description="Interventions planifiées à venir.">Prochaines interventions</CardTitle>
            </CardHeader>
            <CardContent className="pt-3">
              {data.upcomingWorkOrders.length === 0 ? (
                <EmptyState
                  title="Aucune intervention à venir"
                  description="Aucune intervention planifiée dans le périmètre."
                />
              ) : (
                <ul className="divide-y divide-line">
                  {data.upcomingWorkOrders.map((order) => (
                    <li key={order.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link
                            href={`/work-orders/${order.id}`}
                            className="block truncate text-sm font-semibold text-navy-950 hover:underline"
                          >
                            {order.title}
                          </Link>
                          <p className="mt-0.5 truncate text-xs text-muted">{order.siteName}</p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-xs font-bold text-navy-900">
                            {formatShortDate(order.scheduledDate)}
                          </p>
                          <p className="mt-1 text-[10px] text-muted">{order.reference}</p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle description="Calculs et périmètre du tableau de bord.">
                Lecture des indicateurs
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs leading-5 text-muted">
              <div>
                <p className="font-semibold text-navy-900">Taux de réalisation</p>
                <ProgressBar value={kpis.completionRate} tone="success" className="mt-2" />
                <p className="mt-2">
                  {formatPercent(kpis.completionRate)} des interventions non annulées sont validées
                  ou clôturées.
                </p>
              </div>
              <p>
                Le taux affiché mesure l&apos;avancement des interventions, <strong>pas</strong> la
                conformité globale d&apos;une installation.
              </p>
              <p className="flex items-center gap-1.5">
                <Clock3 className="size-3.5 text-brand-600" aria-hidden="true" />
                Dernière actualisation : {formatDate(new Date())}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
