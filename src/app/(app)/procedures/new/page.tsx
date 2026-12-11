import type { Metadata } from "next";
import { Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui";
import { FormActions, FormError, SelectField, TextField } from "@/components/form-fields";
import { WORK_ORDER_TYPE_LABELS } from "@/lib/labels";
import { PERMISSIONS } from "@/lib/permissions";
import { createProcedureAction } from "@/server/actions/procedures";
import { requireActor, requireAnyPermission } from "@/server/auth/actor";
import { getEquipmentCategories, getTechnicalDomains } from "@/server/services/procedures";

export const metadata: Metadata = { title: "Nouvelle procédure" };

export const dynamic = "force-dynamic";

export default async function NewProcedurePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requireAnyPermission(actor, [PERMISSIONS.PROCEDURE_MANAGE, PERMISSIONS.PROCEDURE_AUTHOR]);
  const params = await searchParams;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;
  const categories = await getEquipmentCategories(actor);
  const domains = await getTechnicalDomains(actor);

  return (
    <>
      <PageHeader
        eyebrow="Référentiel métier"
        title="Nouvelle procédure"
        description="Créez une procédure et sa première version brouillon. Les étapes seront ajoutées dans la version."
      />
      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle description="Référence, famille et type d'intervention.">Procédure</CardTitle>
        </CardHeader>
        <CardContent>
          <FormError message={error} />
          <form action={createProcedureAction}>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Référence *" name="reference" required placeholder="PROC-SPR-002" />
              <TextField label="Titre *" name="title" required placeholder="Contrôle périodique…" />
              <SelectField
                label="Domaine technique"
                name="technicalDomainId"
                defaultValue=""
                options={[
                  { value: "", label: "Non spécifique" },
                  ...domains.map((domain) => ({ value: domain.id, label: domain.label })),
                ]}
              />
              <SelectField
                label="Famille d'équipement"
                name="equipmentCategoryId"
                defaultValue=""
                options={[
                  { value: "", label: "Non spécifique" },
                  ...categories.map((category) => ({ value: category.id, label: category.name })),
                ]}
              />
              <SelectField
                label="Type d'intervention *"
                name="interventionType"
                required
                defaultValue="preventive"
                options={Object.entries(WORK_ORDER_TYPE_LABELS).map(([value, label]) => ({
                  value,
                  label,
                }))}
              />
            </div>
            <FormActions cancelHref="/procedures" submitLabel="Créer la procédure" />
          </form>
        </CardContent>
      </Card>
    </>
  );
}
