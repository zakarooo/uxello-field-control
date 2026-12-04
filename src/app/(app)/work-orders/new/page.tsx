import type { Metadata } from "next";
import { Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui";
import { FormActions, FormError, SelectField, TextAreaField, TextField } from "@/components/form-fields";
import { WORK_ORDER_TYPE_LABELS, PRIORITY_LABELS } from "@/lib/labels";
import { PERMISSIONS } from "@/lib/permissions";
import { createWorkOrderAction } from "@/server/actions/execution";
import { requireActor, requirePermission } from "@/server/auth/actor";
import { getOrganizationUsers } from "@/server/services/catalog";
import { getSiteOptions } from "@/server/services/portfolio";

export const metadata: Metadata = { title: "Nouvelle intervention" };

export const dynamic = "force-dynamic";

export default async function NewWorkOrderPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.WORK_ORDER_MANAGE);
  const params = await searchParams;
  const siteId = Array.isArray(params.site) ? params.site[0] : params.site;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;
  const [sites, users] = await Promise.all([
    getSiteOptions(actor),
    getOrganizationUsers(actor),
  ]);
  const selectedSite = sites.find((site) => site.id === siteId);

  return (
    <>
      <PageHeader
        eyebrow="Terrain"
        title="Nouvelle intervention"
        description="Créez un ordre de travail, planifiez-le et affectez un responsable."
      />
      <Card className="max-w-4xl">
        <CardHeader>
          <CardTitle description="La référence est générée automatiquement.">Ordre de travail</CardTitle>
        </CardHeader>
        <CardContent>
          <FormError message={error} />
          <form action={createWorkOrderAction}>
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                label="Site *"
                name="siteId"
                required
                defaultValue={selectedSite?.id ?? ""}
                options={[
                  { value: "", label: "Sélectionner un site" },
                  ...sites.map((site) => ({
                    value: site.id,
                    label: `${site.customerName} — ${site.name}`,
                  })),
                ]}
                className="sm:col-span-2"
              />
              <SelectField
                label="Type *"
                name="type"
                required
                defaultValue="preventive"
                options={Object.entries(WORK_ORDER_TYPE_LABELS).map(([value, label]) => ({ value, label }))}
              />
              <SelectField
                label="Priorité *"
                name="priority"
                required
                defaultValue="medium"
                options={Object.entries(PRIORITY_LABELS).map(([value, label]) => ({ value, label }))}
              />
              <TextField label="Titre *" name="title" required className="sm:col-span-2" placeholder="Objet de l'intervention" />
              <TextField label="Date prévue" name="scheduledDate" type="date" />
              <SelectField
                label="Responsable"
                name="responsibleId"
                defaultValue=""
                options={[
                  { value: "", label: "Non affecté" },
                  ...users.map((user) => ({ value: user.id, label: user.name })),
                ]}
              />
            </div>
            <div className="mt-3">
              <TextAreaField label="Description" name="description" rows={4} placeholder="Contexte, consignes, périmètre…" />
            </div>
            <FormActions cancelHref="/work-orders" submitLabel="Créer l'intervention" />
          </form>
        </CardContent>
      </Card>
    </>
  );
}
