import type { Metadata } from "next";
import Link from "next/link";
import { Building2, MapPin, TriangleAlert } from "lucide-react";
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
} from "@/components/ui";
import { parseListFilters } from "@/lib/filters";
import { formatDate } from "@/lib/labels";
import { PERMISSIONS } from "@/lib/permissions";
import { can, requireActor, requireAnyPermission } from "@/server/auth/actor";
import { getClientsOverview } from "@/server/services/portfolio";

export const metadata: Metadata = {
  title: "Clients & sites",
};

export const dynamic = "force-dynamic";

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requireAnyPermission(actor, [PERMISSIONS.CUSTOMER_READ, PERMISSIONS.SITE_READ]);
  const filters = parseListFilters(await searchParams);
  const sites = await getClientsOverview(actor, filters);
  const customerCount = new Set(sites.map((site) => site.customerId)).size;
  const totalEquipment = sites.reduce((sum, site) => sum + site.equipmentCount, 0);
  const openAnomalies = sites.reduce((sum, site) => sum + site.openAnomalies, 0);

  return (
    <>
      <PageHeader
        eyebrow="Patrimoine"
        title="Clients & sites"
        description="Établissements, sites et locaux suivis dans votre périmètre. Les données affichées sont entièrement fictives."
        actions={
          <>
            <Badge tone="neutral">
              {customerCount} client{customerCount > 1 ? "s" : ""} · {sites.length} site
              {sites.length > 1 ? "s" : ""}
            </Badge>
            {can(actor, PERMISSIONS.CUSTOMER_MANAGE) ? (
              <LinkButton href="/clients/new">Nouveau client</LinkButton>
            ) : null}
          </>
        }
      />

      <ListFilterBar
        action="/clients"
        searchValue={filters.q ?? undefined}
        searchPlaceholder="Client, site, code ou ville…"
        resetHref="/clients"
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Sites visibles</p>
              <p className="mt-1 text-2xl font-bold text-navy-950">{sites.length}</p>
            </div>
            <MapPin className="size-5 text-brand-600" aria-hidden="true" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Équipements</p>
              <p className="mt-1 text-2xl font-bold text-navy-950">{totalEquipment}</p>
            </div>
            <Building2 className="size-5 text-navy-500" aria-hidden="true" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Anomalies ouvertes</p>
              <p className="mt-1 text-2xl font-bold text-navy-950">{openAnomalies}</p>
            </div>
            <TriangleAlert className="size-5 text-warning-600" aria-hidden="true" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle description="Sélectionnez un site pour consulter ses interventions.">
            Portefeuille de sites
          </CardTitle>
        </CardHeader>
        <CardContent className="px-0 pb-0 pt-2">
          {sites.length === 0 ? (
            <EmptyState
              title="Aucun site dans votre périmètre"
              description="Modifiez la recherche ou vérifiez vos affectations de sites."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead>
                  <tr className="border-y border-line bg-navy-50/60 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                    <th scope="col" className="px-5 py-2.5">Client</th>
                    <th scope="col" className="px-5 py-2.5">Site</th>
                    <th scope="col" className="px-5 py-2.5">Ville</th>
                    <th scope="col" className="px-5 py-2.5">Entité</th>
                    <th scope="col" className="px-5 py-2.5 text-right">Équipements</th>
                    <th scope="col" className="px-5 py-2.5 text-right">Anomalies</th>
                    <th scope="col" className="px-5 py-2.5">Dernière intervention</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {sites.map((site) => (
                    <tr key={site.id} className="transition hover:bg-navy-50/40">
                      <td className="px-5 py-3 font-semibold text-navy-950">
                        <Link href={`/clients/${site.customerId}`} className="hover:text-brand-700 hover:underline">
                          {site.customerName}
                        </Link>
                      </td>
                      <td className="px-5 py-3">
                        <Link
                          href={`/sites/${site.id}`}
                          className="font-semibold text-brand-700 hover:underline"
                        >
                          {site.name}
                        </Link>
                        <p className="mt-0.5 font-mono text-[10px] text-muted">{site.code}</p>
                      </td>
                      <td className="px-5 py-3 text-muted">{site.city ?? "—"}</td>
                      <td className="px-5 py-3 text-xs text-muted">{site.businessUnitName ?? "—"}</td>
                      <td className="px-5 py-3 text-right font-semibold text-navy-900">{site.equipmentCount}</td>
                      <td className="px-5 py-3 text-right">
                        {site.openAnomalies > 0 ? (
                          <Badge tone="warning">{site.openAnomalies}</Badge>
                        ) : (
                          <span className="text-muted">0</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-muted">
                        {formatDate(site.lastIntervention)}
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
