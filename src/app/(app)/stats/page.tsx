import type { Metadata } from "next";
import { BarChart3, ClipboardCheck, Gauge, TimerOff, TriangleAlert } from "lucide-react";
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
import { PERMISSIONS } from "@/lib/permissions";
import { formatPercent } from "@/lib/labels";
import { requireActor, requirePermission } from "@/server/auth/actor";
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
  requirePermission(actor, PERMISSIONS.STATS_READ);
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
        <InlineNotice tone="info" title="Deux lectures distinctes">
          Le taux de réalisation mesure l&apos;avancement des interventions. Le taux de conformité
          porte uniquement sur les contrôles évalués (conformes et non conformes) : les contrôles non
          testés, non applicables ou non renseignés ne valent jamais conformité.
        </InlineNotice>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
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
          label="Conformité des contrôles"
          value={formatPercent(data.kpis.conformityRate)}
          hint={`${data.controlResults.conforme} conformes / ${data.controlResults.conforme + data.controlResults.nonConforme} évalués`}
          icon={<ClipboardCheck className="size-4" aria-hidden="true" />}
          tone={data.kpis.conformityRate >= 0.9 ? "success" : "warning"}
        />
        <KpiCard
          label="Contrôles non testés ou non renseignés"
          value={data.kpis.nonTestedControls}
          hint={`${data.controlResults.nonTeste} non testé(s) · ${data.controlResults.pending} non renseigné(s) · ${data.controlResults.nonApplicable} non applicable(s)`}
          icon={<TriangleAlert className="size-4" aria-hidden="true" />}
          tone={data.kpis.nonTestedControls > 0 ? "warning" : "neutral"}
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
            <p className="font-semibold text-navy-900">Conformité des contrôles évalués</p>
            <ProgressBar value={data.controlResults.conformityRate} tone="brand" className="mt-2" />
            <p className="mt-2 text-xs leading-5">
              {data.controlResults.conforme} conforme(s), {data.controlResults.nonConforme} non
              conforme(s), {data.controlResults.nonApplicable} non applicable(s),{" "}
              {data.controlResults.nonTeste} non testé(s), {data.controlResults.pending} non
              renseigné(s).
            </p>
          </div>
          <div>
            <p className="font-semibold text-navy-900">Limites de lecture</p>
            <ul className="mt-2 space-y-1 text-xs leading-5">
              <li>• Les contrôles non testés ne sont jamais comptés comme conformes.</li>
              <li>• Les contrôles non applicables sont exclus du taux de conformité.</li>
              <li>• Le taux de conformité ne vaut pas conformité globale de l&apos;installation.</li>
              <li>• Les seuils et règles métier doivent être validés par un expert.</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
