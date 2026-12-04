import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, PageHeader, StatusBadge } from "@/components/ui";
import { FormError } from "@/components/form-fields";
import { PERMISSIONS } from "@/lib/permissions";
import { SEVERITY_LABELS, PRIORITY_LABELS } from "@/lib/labels";
import { createAnomalySeverityRuleAction } from "@/server/actions/quality";
import { requireActor, requirePermission } from "@/server/auth/actor";
import { getAnomalySeverityRules } from "@/server/services/quality";
import { getEquipmentCategories } from "@/server/services/procedures";

export const metadata: Metadata = { title: "Matrice de gravité" };

export const dynamic = "force-dynamic";

export default async function AnomalyRulesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.ANOMALY_MANAGE);
  const query = await searchParams;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const [rules, categories] = await Promise.all([
    getAnomalySeverityRules(actor),
    getEquipmentCategories(actor),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Qualité et sécurité"
        title="Matrice de gravité des anomalies"
        description="Propose une gravité et une priorité selon la famille d'équipement. La règle est indicative et doit être confirmée par le technicien."
        actions={
          <Link href="/anomalies" className="text-xs font-bold text-brand-700 hover:underline">
            Retour aux anomalies
          </Link>
        }
      />

      <FormError message={error} />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(320px,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle description="Règles actives et inactives de l'organisation.">
              Règles configurées
            </CardTitle>
            <Badge tone="neutral">{rules.length}</Badge>
          </CardHeader>
          <CardContent className="px-0 pb-0 pt-2">
            {rules.length === 0 ? (
              <p className="px-5 py-6 text-sm text-muted">
                Aucune règle. Les anomalies proposeront une gravité moyenne par défaut.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {rules.map((rule) => (
                  <li key={rule.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <div>
                      <p className="text-sm font-semibold text-navy-950">{rule.label}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        {rule.categoryName ?? "Toutes les familles"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge kind="severity" value={rule.severity} />
                      <StatusBadge kind="priority" value={rule.priority} />
                      <Badge tone={rule.isActive ? "success" : "neutral"}>
                        {rule.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle description="La règle la plus spécifique à la famille est utilisée.">
              Nouvelle règle
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form action={createAnomalySeverityRuleAction} className="space-y-2">
              <input name="label" required placeholder="Libellé de la règle *" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
              <select name="equipmentCategoryId" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm">
                <option value="">Toutes les familles</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select name="severity" required defaultValue="medium" className="h-10 rounded-lg border border-line bg-white px-3 text-sm">
                  {Object.entries(SEVERITY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
                <select name="priority" required defaultValue="medium" className="h-10 rounded-lg border border-line bg-white px-3 text-sm">
                  {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs text-navy-800">
                <input type="checkbox" name="isActive" defaultChecked /> Règle active
              </label>
              <Button type="submit" size="sm">Créer la règle</Button>
            </form>
            <p className="mt-3 text-[10px] leading-4 text-muted">
              Données de configuration fictives. La gravité proposée ne remplace pas l&apos;analyse
              du technicien ni les règles de sécurité du site.
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
