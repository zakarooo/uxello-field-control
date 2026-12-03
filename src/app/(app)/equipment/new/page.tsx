import type { Metadata } from "next";
import { Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui";
import { FormActions, FormError, SelectField, TextAreaField, TextField } from "@/components/form-fields";
import { EQUIPMENT_STATUS_LABELS } from "@/lib/labels";
import { PERMISSIONS } from "@/lib/permissions";
import { createEquipmentAction } from "@/server/actions/catalog";
import { requireActor, requirePermission } from "@/server/auth/actor";
import { getBuildingAndZoneOptions } from "@/server/services/catalog";
import { getEquipmentCategoryOptions, getSiteOptions } from "@/server/services/portfolio";

export const metadata: Metadata = { title: "Nouvel équipement" };

export const dynamic = "force-dynamic";

export default async function NewEquipmentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.EQUIPMENT_MANAGE);
  const params = await searchParams;
  const siteId = Array.isArray(params.site) ? params.site[0] : params.site;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;
  const [sites, categories] = await Promise.all([
    getSiteOptions(actor),
    getEquipmentCategoryOptions(),
  ]);
  const selectedSite = sites.find((site) => site.id === siteId);
  const location = selectedSite
    ? await getBuildingAndZoneOptions(actor, selectedSite.id)
    : { buildings: [], zones: [] };

  return (
    <>
      <PageHeader
        eyebrow="Patrimoine"
        title="Nouvel équipement"
        description="Créez une fiche équipement. Un QR code opaque sera généré automatiquement."
      />
      <Card className="max-w-4xl">
        <CardHeader>
          <CardTitle description="Identification, localisation et état.">Fiche équipement</CardTitle>
        </CardHeader>
        <CardContent>
          <FormError message={error} />
          <form action={createEquipmentAction}>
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
                hint="Les bâtiments et zones ci-dessous correspondent au site présélectionné."
              />
              <SelectField
                label="Famille d'équipement *"
                name="categoryId"
                required
                defaultValue=""
                options={[
                  { value: "", label: "Sélectionner une famille" },
                  ...categories.map((category) => ({ value: category.id, label: category.name })),
                ]}
              />
              <TextField label="Référence interne *" name="internalRef" required placeholder="SPR-XXX-001" />
              <TextField label="Numéro de série" name="serialNumber" />
              <TextField label="Marque" name="brand" />
              <TextField label="Modèle" name="model" />
              <SelectField
                label="État *"
                name="status"
                required
                defaultValue="in_service"
                options={Object.entries(EQUIPMENT_STATUS_LABELS).map(([value, label]) => ({ value, label }))}
              />
              <TextField label="Date d'installation" name="installedAt" type="date" />
              <SelectField
                label="Bâtiment"
                name="buildingId"
                defaultValue=""
                options={[
                  { value: "", label: "Non affecté" },
                  ...location.buildings.map((building) => ({ value: building.id, label: building.name })),
                ]}
              />
              <SelectField
                label="Zone"
                name="zoneId"
                defaultValue=""
                options={[
                  { value: "", label: "Non affectée" },
                  ...location.zones.map((zone) => ({ value: zone.id, label: zone.name })),
                ]}
              />
            </div>
            <div className="mt-3">
              <TextAreaField label="Localisation précise" name="locationNote" rows={3} placeholder="Local technique, niveau, repère…" />
            </div>
            <FormActions cancelHref={selectedSite ? `/sites/${selectedSite.id}` : "/equipment"} submitLabel="Créer l'équipement" />
          </form>
        </CardContent>
      </Card>
    </>
  );
}
