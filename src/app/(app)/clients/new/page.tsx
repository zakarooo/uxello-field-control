import type { Metadata } from "next";
import { Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui";
import { FormActions, FormError, SelectField, TextAreaField, TextField } from "@/components/form-fields";
import { PERMISSIONS } from "@/lib/permissions";
import { createCustomerAction } from "@/server/actions/catalog";
import { requireActor, requirePermission } from "@/server/auth/actor";
import { getBusinessUnitOptions } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Nouveau client" };

export const dynamic = "force-dynamic";

export default async function NewCustomerPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.CUSTOMER_MANAGE);
  const params = await searchParams;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;
  const units = await getBusinessUnitOptions(actor);

  return (
    <>
      <PageHeader
        eyebrow="Clients"
        title="Nouveau client"
        description="Créez une fiche client fictive. Le code doit être unique dans l'organisation."
      />

      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle description="Les champs marqués d'un astérisque sont obligatoires.">
            Identité du client
          </CardTitle>
        </CardHeader>
        <CardContent>
          <FormError message={error} />
          <form action={createCustomerAction}>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Nom du client *" name="name" required placeholder="Ex. Laiterie du Val Clair (fictif)" />
              <TextField label="Code *" name="code" required placeholder="CLI-EXEMPLE" hint="Lettres, chiffres et tirets." />
              <SelectField
                label="Entité"
                name="businessUnitId"
                defaultValue=""
                options={[
                  { value: "", label: "Non affectée" },
                  ...units.map((unit) => ({ value: unit.id, label: unit.name })),
                ]}
                className="sm:col-span-2"
              />
              <TextField label="E-mail de contact" name="contactEmail" type="email" />
              <TextField label="Téléphone de contact" name="contactPhone" />
            </div>
            <div className="mt-3">
              <TextAreaField label="Adresse" name="address" rows={3} />
            </div>
            <FormActions cancelHref="/clients" submitLabel="Créer le client" />
          </form>
        </CardContent>
      </Card>
    </>
  );
}
