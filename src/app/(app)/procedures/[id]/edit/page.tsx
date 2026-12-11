import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui";
import { FormActions, FormError, SelectField, TextField } from "@/components/form-fields";
import { WORK_ORDER_TYPE_LABELS } from "@/lib/labels";
import { PERMISSIONS } from "@/lib/permissions";
import { updateProcedureAction } from "@/server/actions/procedures";
import { requireActor, requireAnyPermission } from "@/server/auth/actor";
import { getEquipmentCategories, getProcedureDetail, getTechnicalDomains } from "@/server/services/procedures";

export const metadata: Metadata = { title: "Modifier la procédure" };

export const dynamic = "force-dynamic";

export default async function EditProcedurePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requireAnyPermission(actor, [PERMISSIONS.PROCEDURE_MANAGE, PERMISSIONS.PROCEDURE_AUTHOR]);
  const { id } = await params;
  const detail = await getProcedureDetail(actor, id);
  if (!detail) notFound();
  const query = await searchParams;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const categories = await getEquipmentCategories(actor);
  const domains = await getTechnicalDomains(actor);

  return (
    <>
      <PageHeader
        eyebrow={detail.procedure.reference}
        title={`Modifier ${detail.procedure.title}`}
        description="La référence et la famille s'appliquent à toutes les versions. Les versions publiées restent immuables."
      />
      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle description="Métadonnées de la procédure.">Procédure</CardTitle>
        </CardHeader>
        <CardContent>
          <FormError message={error} />
          <form action={updateProcedureAction}>
            <input type="hidden" name="procedureId" value={detail.procedure.id} />
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Référence *" name="reference" defaultValue={detail.procedure.reference} required />
              <TextField label="Titre *" name="title" defaultValue={detail.procedure.title} required />
              <SelectField
                label="Domaine technique"
                name="technicalDomainId"
                defaultValue={detail.procedure.technicalDomainId ?? ""}
                options={[
                  { value: "", label: "Non spécifique" },
                  ...domains.map((domain) => ({ value: domain.id, label: domain.label })),
                ]}
              />
              <SelectField
                label="Famille d'équipement"
                name="equipmentCategoryId"
                defaultValue={detail.procedure.equipmentCategoryId ?? ""}
                options={[
                  { value: "", label: "Non spécifique" },
                  ...categories.map((category) => ({ value: category.id, label: category.name })),
                ]}
              />
              <SelectField
                label="Type d'intervention *"
                name="interventionType"
                required
                defaultValue={detail.procedure.interventionType}
                options={Object.entries(WORK_ORDER_TYPE_LABELS).map(([value, label]) => ({
                  value,
                  label,
                }))}
              />
            </div>
            <FormActions cancelHref={`/procedures/${detail.procedure.id}`} submitLabel="Enregistrer" />
          </form>
        </CardContent>
      </Card>
    </>
  );
}
