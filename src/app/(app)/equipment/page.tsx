import type { Metadata } from "next";
import Link from "next/link";
import { Boxes, CircleAlert } from "lucide-react";
import { ListFilterBar } from "@/components/list-filter-bar";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  LinkButton,
  PageHeader,
  StatusBadge,
} from "@/components/ui";
import { parseListFilters } from "@/lib/filters";
import { formatDate } from "@/lib/labels";
import { PERMISSIONS } from "@/lib/permissions";
import { can, requireActor, requirePermission } from "@/server/auth/actor";
import {
  getEquipmentCategoryOptions,
  getEquipmentList,
  getSiteOptions,
} from "@/server/services/portfolio";

export const metadata: Metadata = {
  title: "Patrimoine",
};

export const dynamic = "force-dynamic";

const statusOptions = [
  { value: "", label: "Tous les états" },
  { value: "in_service", label: "En service" },
  { value: "degraded", label: "Dégradé" },
  { value: "out_of_service", label: "Hors service" },
  { value: "decommissioned", label: "Décommissionné" },
];

export default async function EquipmentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.EQUIPMENT_READ);
  const filters = parseListFilters(await searchParams);
  const [items, sites, categories] = await Promise.all([
    getEquipmentList(actor, filters),
    getSiteOptions(actor),
    getEquipmentCategoryOptions(),
  ]);

  const degraded = items.filter((item) => item.status === "degraded").length;
  const outOfService = items.filter((item) => item.status === "out_of_service").length;

  return (
    <>
      <PageHeader
        eyebrow="Patrimoine"
        title="Équipements et installations"
        description="Fiche patrimoniale synthétique des équipements visibles dans votre périmètre. Les QR codes, documents et historiques détaillés arriveront au lot 1."
        actions={
          <>
            <Badge tone="neutral">{items.length} équipement(s)</Badge>
            {can(actor, PERMISSIONS.EQUIPMENT_MANAGE) ? (
              <LinkButton href="/equipment/new">Nouvel équipement</LinkButton>
            ) : null}
          </>
        }
      />

      <ListFilterBar
        action="/equipment"
        searchValue={filters.q ?? undefined}
        searchPlaceholder="Référence, série, marque, modèle…"
        resetHref="/equipment"
        fields={[
          {
            name: "site",
            label: "Site",
            value: filters.siteId ?? "",
            options: [
              { value: "", label: "Tous les sites" },
              ...sites.map((site) => ({
                value: site.id,
                label: `${site.customerName} — ${site.name}`,
              })),
            ],
          },
          {
            name: "category",
            label: "Famille",
            value: filters.category ?? "",
            options: [
              { value: "", label: "Toutes les familles" },
              ...categories.map((category) => ({ value: category.code, label: category.name })),
            ],
          },
          {
            name: "status",
            label: "État",
            value: filters.status ?? "",
            options: statusOptions,
          },
        ]}
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Équipements listés</p>
              <p className="mt-1 text-2xl font-bold text-navy-950">{items.length}</p>
            </div>
            <Boxes className="size-5 text-brand-600" aria-hidden="true" />
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">État dégradé</p>
            <p className="mt-1 text-2xl font-bold text-warning-700">{degraded}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Hors service</p>
              <p className="mt-1 text-2xl font-bold text-danger-600">{outOfService}</p>
            </div>
            <CircleAlert className="size-5 text-danger-500" aria-hidden="true" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle description="Références internes, localisation et état des équipements.">
            Inventaire
          </CardTitle>
        </CardHeader>
        <CardContent className="px-0 pb-0 pt-2">
          {items.length === 0 ? (
            <EmptyState
              title="Aucun équipement trouvé"
              description="Aucun équipement ne correspond aux filtres ou à votre périmètre."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead>
                  <tr className="border-y border-line bg-navy-50/60 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                    <th scope="col" className="px-5 py-2.5">Référence</th>
                    <th scope="col" className="px-5 py-2.5">Famille</th>
                    <th scope="col" className="px-5 py-2.5">Site / client</th>
                    <th scope="col" className="px-5 py-2.5">Marque / modèle</th>
                    <th scope="col" className="px-5 py-2.5">N° de série</th>
                    <th scope="col" className="px-5 py-2.5">État</th>
                    <th scope="col" className="px-5 py-2.5">Installation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {items.map((item) => (
                    <tr key={item.id} className="transition hover:bg-navy-50/40">
                      <td className="whitespace-nowrap px-5 py-3">
                        <Link
                          href={`/equipment/${item.id}`}
                          className="font-mono text-xs font-bold text-brand-700 hover:underline"
                        >
                          {item.internalRef}
                        </Link>
                      </td>
                      <td className="px-5 py-3">
                        <p className="font-semibold text-navy-900">{item.categoryName}</p>
                        <p className="mt-0.5 text-[10px] text-muted">{item.categoryFamily}</p>
                      </td>
                      <td className="px-5 py-3">
                        <p className="font-medium text-navy-900">{item.siteName}</p>
                        <p className="mt-0.5 text-xs text-muted">{item.customerName}</p>
                      </td>
                      <td className="px-5 py-3 text-xs text-muted">
                        {[item.brand, item.model].filter(Boolean).join(" · ") || "—"}
                      </td>
                      <td className="px-5 py-3 font-mono text-[11px] text-muted">
                        {item.serialNumber ?? "—"}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge kind="equipment" value={item.status} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-muted">
                        {formatDate(item.installedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
