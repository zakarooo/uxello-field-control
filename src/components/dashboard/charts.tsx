import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, EmptyState } from "@/components/ui";
import { ACTIVITY_OPTIONS } from "@/lib/filters";
import { SEVERITY_LABELS, labelFor } from "@/lib/labels";
import { cn } from "@/lib/utils";

const severityOrder = ["critical", "high", "medium", "low"] as const;

const severityColors: Record<string, string> = {
  critical: "bg-danger-500",
  high: "bg-warning-600",
  medium: "bg-brand-400",
  low: "bg-navy-300",
};

const activityColors = ["bg-navy-900", "bg-brand-600", "bg-brand-400", "bg-navy-500", "bg-success-600", "bg-purple-600"];

export function SeverityChart({
  data,
}: {
  data: Array<{ severity: string; count: number }>;
}) {
  const bySeverity = new Map(data.map((row) => [row.severity, row.count]));
  const total = data.reduce((sum, row) => sum + row.count, 0);
  const max = Math.max(1, ...data.map((row) => row.count));

  return (
    <Card>
      <CardHeader>
        <CardTitle description="Anomalies encore ouvertes, toutes périodes filtrées.">
          Anomalies par gravité
        </CardTitle>
        <span className="text-2xl font-bold text-navy-950">{total}</span>
      </CardHeader>
      <CardContent className="pt-4">
        {total === 0 ? (
          <EmptyState
            title="Aucune anomalie ouverte"
            description="Aucune anomalie ne correspond aux filtres sélectionnés."
          />
        ) : (
          <ul className="space-y-4">
            {severityOrder.map((severity) => {
              const count = bySeverity.get(severity) ?? 0;
              return (
                <li key={severity}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                    <Link
                      href={`/anomalies?severity=${severity}`}
                      className="font-semibold text-navy-900 hover:text-brand-700 hover:underline"
                    >
                      {labelFor(SEVERITY_LABELS, severity)}
                    </Link>
                    <span className="font-bold text-navy-950">{count}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-navy-100">
                    <div
                      className={cn("h-full rounded-full", severityColors[severity])}
                      style={{ width: `${(count / max) * 100}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <Link
          href="/anomalies"
          className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-brand-700 hover:text-brand-800 hover:underline"
        >
          Ouvrir le registre des anomalies
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </CardContent>
    </Card>
  );
}

export function ActivityChart({
  data,
}: {
  data: Array<{ type: string; count: number }>;
}) {
  const sorted = [...data].sort((a, b) => b.count - a.count);
  const max = Math.max(1, ...sorted.map((row) => row.count));

  return (
    <Card>
      <CardHeader>
        <CardTitle description="Répartition des interventions filtrées par type d'activité.">
          Charge par activité
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4">
        {sorted.length === 0 ? (
          <EmptyState title="Aucune intervention" description="Aucune intervention ne correspond aux filtres." />
        ) : (
          <ul className="space-y-4">
            {sorted.map((row, index) => {
              const label = ACTIVITY_OPTIONS.find((option) => option.value === row.type)?.label ?? row.type;
              return (
                <li key={row.type}>
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                    <Link
                      href={`/work-orders?type=${row.type}`}
                      className="truncate font-semibold text-navy-900 hover:text-brand-700 hover:underline"
                    >
                      {label}
                    </Link>
                    <span className="shrink-0 font-bold text-navy-950">{row.count}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-navy-100">
                    <div
                      className={cn("h-full rounded-full", activityColors[index % activityColors.length])}
                      style={{ width: `${(row.count / max) * 100}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
