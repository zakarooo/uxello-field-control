import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui";
import { FormActions, FormError, SelectField, TextAreaField, TextField } from "@/components/form-fields";
import { EQUIPMENT_STATUS_LABELS } from "@/lib/labels";
import { PERMISSIONS } from "@/lib/permissions";
import { updateEquipmentAction } from "@/server/actions/catalog";
import { requireActor, requirePermission } from "@/server/auth/actor";
import { getBuildingAndZoneOptions, getEquipmentDetail } from "@/server/services/catalog";
import { getEquipmentCategoryOptions, getSiteOptions } from "@/server/services/portfolio";

export const metadata: Metadata = { title: "Modifier l'équipement" };

export const dynamic = "force-dynamic";

export default async function EditEquipmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.EQUIPMENT_MANAGE);
  const { id } = await params;
  const detail = await getEquipmentDetail(actor, id);
  if (!detail) notFound();
  const query = await searchParams;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const [sites, categories, location] = await Promise.all([
    getSiteOptions(actor),
    getEquipmentCategoryOptions(),
    getBuildingAndZoneOptions(actor, detail.equipment.siteId),
  ]);

  return (
    <>
      <PageHeader
        eyebrow={detail.equipment.internalRef}
        title="Modifier l'équipement"
        description={`${detail.equipment.customerName} · ${detail.equipment.siteName}`}
      />
      <Card className="max-w-4xl">
        <CardHeader>
          <CardTitle description="Les modifications sont journalisées.">Fiche équipement</CardTitle>
        </CardHeader>
        <CardContent>
          <FormError message={error} />
          <form action={updateEquipmentAction}>
            <input type="hidden" name="equipmentId" value={detail.equipment.id} />
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                label="Site *"
                name="siteId"
                required
                defaultValue={detail.equipment.siteId}
                options={sites.map((site) => ({
                  value: site.id,
                  label: `${site.customerName} — ${site.name}`,
                }))}
                className="sm:col-span-2"
              />
              <SelectField
                label="Famille d'équipement *"
                name="categoryId"
                required
                defaultValue={detail.equipment.categoryId}
                options={categories.map((category) => ({ value: category.id, label: category.name }))}
              />
              <TextField label="Référence interne *" name="internalRef" defaultValue={detail.equipment.internalRef} required />
              <TextField label="Numéro de série" name="serialNumber" defaultValue={detail.equipment.serialNumber} />
              <TextField label="Marque" name="brand" defaultValue={detail.equipment.brand} />
              <TextField label="Modèle" name="model" defaultValue={detail.equipment.model} />
              <SelectField
                label="État *"
                name="status"
                required
                defaultValue={detail.equipment.status}
                options={Object.entries(EQUIPMENT_STATUS_LABELS).map(([value, label]) => ({ value, label }))}
              />
              <TextField label="Date d'installation" name="installedAt" type="date" defaultValue={detail.equipment.installedAt} />
              <SelectField
                label="Bâtiment"
                name="buildingId"
                defaultValue={detail.equipment.buildingId ?? ""}
                options={[
                  { value: "", label: "Non affecté" },
                  ...location.buildings.map((building) => ({ value: building.id, label: building.name })),
                ]}
              />
              <SelectField
                label="Zone"
                name="zoneId"
                defaultValue={detail.equipment.zoneId ?? ""}
                options={[
                  { value: "", label: "Non affectée" },
                  ...location.zones.map((zone) => ({ value: zone.id, label: zone.name })),
                ]}
              />
            </div>
            <div className="mt-3">
              <TextAreaField label="Localisation précise" name="locationNote" defaultValue={detail.equipment.locationNote} rows={3} />
            </div>
            <FormActions cancelHref={`/equipment/${detail.equipment.id}`} submitLabel="Enregistrer les modifications" />
          </form>
        </CardContent>
      </Card>
    </>
  );
}
