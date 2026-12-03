import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui";
import { FormActions, FormError, SelectField, TextAreaField, TextField } from "@/components/form-fields";
import { PERMISSIONS } from "@/lib/permissions";
import { updateCustomerAction } from "@/server/actions/catalog";
import { requireActor, requirePermission } from "@/server/auth/actor";
import { getBusinessUnitOptions, getCustomerDetail } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Modifier le client" };

export const dynamic = "force-dynamic";

export default async function EditCustomerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.CUSTOMER_MANAGE);
  const { id } = await params;
  const detail = await getCustomerDetail(actor, id);
  if (!detail) notFound();
  const query = await searchParams;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const units = await getBusinessUnitOptions(actor);

  return (
    <>
      <PageHeader
        eyebrow={detail.customer.code}
        title={`Modifier ${detail.customer.name}`}
        description="Les modifications sont journalisées dans l'audit."
      />
      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle description="Coordonnées du client.">Fiche client</CardTitle>
        </CardHeader>
        <CardContent>
          <FormError message={error} />
          <form action={updateCustomerAction}>
            <input type="hidden" name="customerId" value={detail.customer.id} />
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Nom du client *" name="name" defaultValue={detail.customer.name} required />
              <TextField label="Code *" name="code" defaultValue={detail.customer.code} required />
              <SelectField
                label="Entité"
                name="businessUnitId"
                defaultValue={detail.customer.businessUnitId ?? ""}
                options={[
                  { value: "", label: "Non affectée" },
                  ...units.map((unit) => ({ value: unit.id, label: unit.name })),
                ]}
                className="sm:col-span-2"
              />
              <TextField label="E-mail de contact" name="contactEmail" type="email" defaultValue={detail.customer.contactEmail} />
              <TextField label="Téléphone de contact" name="contactPhone" defaultValue={detail.customer.contactPhone} />
            </div>
            <div className="mt-3">
              <TextAreaField label="Adresse" name="address" defaultValue={detail.customer.address} rows={3} />
            </div>
            <FormActions cancelHref={`/clients/${detail.customer.id}`} submitLabel="Enregistrer les modifications" />
          </form>
        </CardContent>
      </Card>
    </>
  );
}
