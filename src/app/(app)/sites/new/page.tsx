import type { Metadata } from "next";
import { Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui";
import { FormActions, FormError, SelectField, TextAreaField, TextField } from "@/components/form-fields";
import { PERMISSIONS } from "@/lib/permissions";
import { createSiteAction } from "@/server/actions/catalog";
import { requireActor, requirePermission } from "@/server/auth/actor";
import { getBusinessUnitOptions, getCustomerOptions } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Nouveau site" };

export const dynamic = "force-dynamic";

export default async function NewSitePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.SITE_MANAGE);
  const params = await searchParams;
  const customerId = Array.isArray(params.customer) ? params.customer[0] : params.customer;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;
  const [customers, units] = await Promise.all([
    getCustomerOptions(actor),
    getBusinessUnitOptions(actor),
  ]);
  const selectedCustomer = customers.find((customer) => customer.id === customerId);

  return (
    <>
      <PageHeader
        eyebrow="Patrimoine"
        title="Nouveau site"
        description="Créez un établissement rattaché à un client et à une entité."
      />
      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle description="Informations d'implantation et d'accès.">Fiche site</CardTitle>
        </CardHeader>
        <CardContent>
          <FormError message={error} />
          <form action={createSiteAction}>
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                label="Client *"
                name="customerId"
                required
                defaultValue={selectedCustomer?.id ?? ""}
                options={[
                  { value: "", label: "Sélectionner un client" },
                  ...customers.map((customer) => ({
                    value: customer.id,
                    label: customer.name,
                  })),
                ]}
                className="sm:col-span-2"
              />
              <TextField label="Nom du site *" name="name" required placeholder="Ex. Site de production (fictif)" />
              <TextField label="Code *" name="code" required placeholder="SITE-EXEMPLE" />
              <SelectField
                label="Entité"
                name="businessUnitId"
                defaultValue={selectedCustomer?.businessUnitId ?? ""}
                options={[
                  { value: "", label: "Entité du client" },
                  ...units.map((unit) => ({ value: unit.id, label: unit.name })),
                ]}
                className="sm:col-span-2"
              />
              <TextField label="Adresse" name="address" className="sm:col-span-2" />
              <TextField label="Code postal" name="postalCode" />
              <TextField label="Ville" name="city" />
            </div>
            <div className="mt-3">
              <TextAreaField
                label="Informations d'accès"
                name="accessNotes"
                rows={3}
                hint="Badge, horaires, EPI, consignes d'accès. Données fictives uniquement."
              />
            </div>
            <FormActions cancelHref={selectedCustomer ? `/clients/${selectedCustomer.id}` : "/clients"} submitLabel="Créer le site" />
          </form>
        </CardContent>
      </Card>
    </>
  );
}
