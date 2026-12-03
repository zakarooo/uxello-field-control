import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui";
import { FormActions, FormError, SelectField, TextAreaField, TextField } from "@/components/form-fields";
import { PERMISSIONS } from "@/lib/permissions";
import { updateSiteAction } from "@/server/actions/catalog";
import { requireActor, requirePermission } from "@/server/auth/actor";
import { getBusinessUnitOptions, getSiteDetail } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Modifier le site" };

export const dynamic = "force-dynamic";

export default async function EditSitePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.SITE_MANAGE);
  const { id } = await params;
  const detail = await getSiteDetail(actor, id);
  if (!detail) notFound();
  const query = await searchParams;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const units = await getBusinessUnitOptions(actor);

  return (
    <>
      <PageHeader
        eyebrow={detail.site.code}
        title={`Modifier ${detail.site.name}`}
        description={`Client : ${detail.site.customerName}. Le changement de client n'est pas autorisé.`}
      />
      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle description="Localisation et consignes d'accès.">Fiche site</CardTitle>
        </CardHeader>
        <CardContent>
          <FormError message={error} />
          <form action={updateSiteAction}>
            <input type="hidden" name="siteId" value={detail.site.id} />
            <input type="hidden" name="customerId" value={detail.site.customerId} />
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Nom du site *" name="name" defaultValue={detail.site.name} required />
              <TextField label="Code *" name="code" defaultValue={detail.site.code} required />
              <SelectField
                label="Entité"
                name="businessUnitId"
                defaultValue={detail.site.businessUnitId ?? ""}
                options={[
                  { value: "", label: "Non affectée" },
                  ...units.map((unit) => ({ value: unit.id, label: unit.name })),
                ]}
                className="sm:col-span-2"
              />
              <TextField label="Adresse" name="address" defaultValue={detail.site.address} className="sm:col-span-2" />
              <TextField label="Code postal" name="postalCode" defaultValue={detail.site.postalCode} />
              <TextField label="Ville" name="city" defaultValue={detail.site.city} />
            </div>
            <div className="mt-3">
              <TextAreaField label="Informations d'accès" name="accessNotes" defaultValue={detail.site.accessNotes} rows={3} />
            </div>
            <FormActions cancelHref={`/sites/${detail.site.id}`} submitLabel="Enregistrer les modifications" />
          </form>
        </CardContent>
      </Card>
    </>
  );
}
