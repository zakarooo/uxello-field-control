import type { Metadata } from "next";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui";
import { PERMISSIONS } from "@/lib/permissions";
import { deactivateValidationRuleAction } from "@/server/actions/validation";
import { can, requireActor } from "@/server/auth/actor";
import { getValidationRules } from "@/server/services/validation";

export const metadata: Metadata = { title: "Règles de validation" };

export const dynamic = "force-dynamic";

export default async function ValidationRulesPage() {
  const actor = await requireActor();
  if (!can(actor, PERMISSIONS.VALIDATION_PERFORM)) {
    return (
      <Card>
        <CardContent>
          <p className="text-sm text-muted">
            Votre rôle ne permet pas de consulter les règles de validation.
          </p>
        </CardContent>
      </Card>
    );
  }

  const rules = await getValidationRules(actor);

  return (
    <>
      <PageHeader
        eyebrow="Validation"
        title="Règles de validation"
        description="Niveaux actifs, ordre d'approbation et application aux interventions critiques."
      />

      <Card>
        <CardHeader>
          <CardTitle description="Les règles sont administrées en base pour ce prototype fictif.">
            Matrice active
          </CardTitle>
          <Badge tone="neutral">{rules.length}</Badge>
        </CardHeader>
        <CardContent className="pt-3">
          {rules.length === 0 ? (
            <p className="text-sm text-muted">Aucune règle active.</p>
          ) : (
            <ul className="space-y-3">
              {rules.map((rule) => (
                <li
                  key={rule.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-2.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-navy-950">{rule.label}</p>
                    <p className="mt-0.5 text-[10px] text-muted">
                      Niveau {rule.position} · {rule.level} ·{" "}
                      {rule.criticalOnly ? "interventions critiques" : "toutes interventions"}
                    </p>
                  </div>
                  <form action={deactivateValidationRuleAction}>
                    <input type="hidden" name="ruleId" value={rule.id} />
                    <Button type="submit" size="sm" variant="secondary">
                      Désactiver
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-[10px] leading-4 text-muted">
            Désactiver une règle ne modifie pas les cycles de validation déjà créés. Les décisions et
            signatures restent tracées.
          </p>
        </CardContent>
      </Card>
    </>
  );
}
