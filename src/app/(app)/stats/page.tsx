import type { Metadata } from "next";
import { BarChart3, Gauge, TimerOff, TriangleAlert } from "lucide-react";
import { DashboardFilters } from "@/components/dashboard/dashboard-filters";
import { ActivityChart, SeverityChart } from "@/components/dashboard/charts";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  InlineNotice,
  KpiCard,
  PageHeader,
  ProgressBar,
} from "@/components/ui";
import { parseDashboardFilters } from "@/lib/filters";
import { formatPercent } from "@/lib/labels";
import { requireActor } from "@/server/auth/actor";
import { getDashboardData } from "@/server/services/dashboard";

export const metadata: Metadata = {
  title: "Statistiques",
};

export const dynamic = "force-dynamic";

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  const filters = parseDashboardFilters(await searchParams);
  const data = await getDashboardData(actor, filters);

  return (
    <>
      <PageHeader
        eyebrow="Pilotage"
        title="Statistiques"
        description={`Indicateurs de suivi calculés sur ${data.periodLabel.toLowerCase()} dans votre périmètre.`}
        actions={<BarChart3 className="size-6 text-brand-600" aria-hidden="true" />}
      />

      <DashboardFilters filters={filters} options={data.filterOptions} action="/stats" />

      <div className="mb-4">
        <InlineNotice tone="info" title="Ne pas confondre les indicateurs">
          Le taux de réalisation mesure l&apos;avancement des interventions. Il ne mesure pas la
          conformité des contrôles réalisés, ni la conformité globale d&apos;une installation. Ces
          taux seront calculés séparément lorsque le moteur de checklists sera livré.
        </InlineNotice>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Interventions"
          value={data.kpis.total}
          hint={data.periodLabel}
          icon={<BarChart3 className="size-4" aria-hidden="true" />}
          tone="neutral"
        />
        <KpiCard
          label="Taux de réalisation"
          value={formatPercent(data.kpis.completionRate)}
          hint="Validées ou clôturées, hors annulées"
          icon={<Gauge className="size-4" aria-hidden="true" />}
          tone="success"
        />
        <KpiCard
          label="Anomalies ouvertes"
          value={data.kpis.openAnomalies}
          hint={`Dont ${data.kpis.criticalAnomalies} critique(s)`}
          icon={<TriangleAlert className="size-4" aria-hidden="true" />}
          tone="warning"
        />
        <KpiCard
          label="Actions en retard"
          value={data.kpis.overdueActions}
          hint="Échéance dépassée"
          icon={<TimerOff className="size-4" aria-hidden="true" />}
          tone={data.kpis.overdueActions > 0 ? "danger" : "neutral"}
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <ActivityChart data={data.activityCounts} />
        <SeverityChart data={data.anomaliesBySeverity} />
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle description="Lecture des indicateurs disponibles dans ce lot.">
            Axes de pilotage
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm text-muted sm:grid-cols-2">
          <div>
            <p className="font-semibold text-navy-900">Taux de réalisation des interventions</p>
            <ProgressBar value={data.kpis.completionRate} tone="success" className="mt-2" />
            <p className="mt-2 text-xs leading-5">
              {formatPercent(data.kpis.completionRate)} des interventions non annulées sont validées
              ou clôturées.
            </p>
          </div>
          <div>
            <p className="font-semibold text-navy-900">Indicateurs prévus aux lots suivants</p>
            <ul className="mt-2 space-y-1 text-xs leading-5">
              <li>• Taux de conformité des contrôles réalisés</li>
              <li>• Contrôles non testés et non applicables</li>
              <li>• Délais de traitement et performance par technicien</li>
              <li>• Historique détaillé par site et par période</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
