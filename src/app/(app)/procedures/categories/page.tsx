import type { Metadata } from "next";
import { Layers, Plus } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  PageHeader,
} from "@/components/ui";
import { FormError } from "@/components/form-fields";
import { PERMISSIONS } from "@/lib/permissions";
import {
  createEquipmentCategoryAction,
  updateEquipmentCategoryAction,
} from "@/server/actions/procedures";
import { requireActor, requirePermission } from "@/server/auth/actor";
import { getEquipmentCategories } from "@/server/services/procedures";

export const metadata: Metadata = { title: "Familles d'équipements" };

export const dynamic = "force-dynamic";

export default async function EquipmentCategoriesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.PROCEDURE_MANAGE);
  const query = await searchParams;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const categories = await getEquipmentCategories(actor);

  return (
    <>
      <PageHeader
        eyebrow="Référentiel métier"
        title="Familles d'équipements"
        description="Catégories utilisées pour rattacher les équipements, les procédures et les checklists."
        actions={<Badge tone="neutral">{categories.length} famille(s)</Badge>}
      />

      <FormError message={error} />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
        <Card>
          <CardHeader>
            <CardTitle description="Famille, code et nombre d'équipements rattachés.">Référentiel</CardTitle>
          </CardHeader>
          <CardContent className="px-0 pb-0 pt-2">
            {categories.length === 0 ? (
              <EmptyState title="Aucune famille" icon={<Layers className="size-5" />} />
            ) : (
              <ul className="divide-y divide-line">
                {categories.map((category) => (
                  <li key={category.id} className="px-5 py-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-navy-950">{category.name}</p>
                        <p className="mt-0.5 font-mono text-[10px] text-muted">
                          {category.code} · {category.family}
                        </p>
                        {category.description ? (
                          <p className="mt-1 text-xs text-muted">{category.description}</p>
                        ) : null}
                      </div>
                      <Badge tone={category.equipmentCount > 0 ? "info" : "neutral"}>
                        {category.equipmentCount} équipement(s)
                      </Badge>
                    </div>
                    <details className="mt-2 rounded-lg border border-line bg-navy-50/40 p-2.5">
                      <summary className="cursor-pointer text-[11px] font-bold text-navy-800">Modifier</summary>
                      <form action={updateEquipmentCategoryAction} className="mt-2 space-y-2">
                        <input type="hidden" name="categoryId" value={category.id} />
                        <div className="grid grid-cols-2 gap-2">
                          <input name="code" required defaultValue={category.code} className="h-9 rounded-lg border border-line bg-white px-2 text-xs" />
                          <input name="name" required defaultValue={category.name} className="h-9 rounded-lg border border-line bg-white px-2 text-xs" />
                        </div>
                        <input name="family" required defaultValue={category.family} className="h-9 w-full rounded-lg border border-line bg-white px-2 text-xs" />
                        <input name="description" defaultValue={category.description ?? ""} className="h-9 w-full rounded-lg border border-line bg-white px-2 text-xs" placeholder="Description" />
                        <Button type="submit" size="sm">Enregistrer</Button>
                      </form>
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle description="Ajouter une famille au référentiel.">
              <span className="inline-flex items-center gap-1.5">
                <Plus className="size-3.5" aria-hidden="true" />
                Nouvelle famille
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form action={createEquipmentCategoryAction} className="space-y-2">
              <input name="code" required placeholder="Code * (ex. SPRINKLER)" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
              <input name="name" required placeholder="Nom *" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
              <input name="family" required placeholder="Famille métier *" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
              <input name="description" placeholder="Description" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
              <Button type="submit" size="sm">Créer la famille</Button>
            </form>
            <p className="mt-3 text-[10px] leading-4 text-muted">
              Les familles sont fictives dans le prototype. Aucune classification réglementaire
              n&apos;est revendiquée.
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
