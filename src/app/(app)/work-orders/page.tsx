import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ClipboardList, Flame } from "lucide-react";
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
import {
  WORK_ORDER_STATUS_LABELS,
  WORK_ORDER_TYPE_LABELS,
  formatDate,
  labelFor,
} from "@/lib/labels";
import { PERMISSIONS } from "@/lib/permissions";
import { can, requireActor, requireAnyPermission } from "@/server/auth/actor";
import { getSiteOptions, getWorkOrdersList } from "@/server/services/portfolio";

export const metadata: Metadata = {
  title: "Interventions",
};

export const dynamic = "force-dynamic";

export default async function WorkOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requireAnyPermission(actor, [
    PERMISSIONS.WORK_ORDER_READ_ALL,
    PERMISSIONS.WORK_ORDER_READ_BU,
    PERMISSIONS.WORK_ORDER_READ_SITE,
    PERMISSIONS.WORK_ORDER_READ_ASSIGNED,
    PERMISSIONS.WORK_ORDER_EXECUTE,
    PERMISSIONS.WORK_ORDER_MANAGE,
  ]);
  const filters = parseListFilters(await searchParams);
  const [orders, sites] = await Promise.all([
    getWorkOrdersList(actor, filters),
    getSiteOptions(actor),
  ]);

  const inProgress = orders.filter((order) => order.status === "in_progress").length;
  const pending = orders.filter((order) => order.status === "pending_validation").length;
  const critical = orders.filter((order) => order.priority === "critical").length;

  const statusOptions = [
    { value: "", label: "Tous les statuts" },
    ...Object.entries(WORK_ORDER_STATUS_LABELS).map(([value, label]) => ({ value, label })),
  ];
  const typeOptions = [
    { value: "", label: "Tous les types" },
    ...Object.entries(WORK_ORDER_TYPE_LABELS).map(([value, label]) => ({ value, label })),
  ];

  return (
    <>
      <PageHeader
        eyebrow="Terrain"
        title="Interventions"
        description="Ordres de travail visibles selon votre rôle, votre entité et vos affectations."
        actions={
          <>
            <Badge tone="neutral">{orders.length} intervention(s)</Badge>
            {can(actor, PERMISSIONS.WORK_ORDER_MANAGE) ? (
              <LinkButton href="/work-orders/new">Nouvelle intervention</LinkButton>
            ) : null}
          </>
        }
      />

      <ListFilterBar
        action="/work-orders"
        searchValue={filters.q ?? undefined}
        searchPlaceholder="Référence, titre, client ou site…"
        resetHref="/work-orders"
        fields={[
          {
            name: "status",
            label: "Statut",
            value: filters.status ?? "",
            options: statusOptions,
          },
          {
            name: "type",
            label: "Type",
            value: filters.type ?? "",
            options: typeOptions,
          },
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
        ]}
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">En cours</p>
              <p className="mt-1 text-2xl font-bold text-navy-950">{inProgress}</p>
            </div>
            <ClipboardList className="size-5 text-brand-600" aria-hidden="true" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">À valider</p>
              <p className="mt-1 text-2xl font-bold text-navy-950">{pending}</p>
            </div>
            <CalendarDays className="size-5 text-purple-600" aria-hidden="true" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Priorité critique</p>
              <p className="mt-1 text-2xl font-bold text-navy-950">{critical}</p>
            </div>
            <Flame className="size-5 text-danger-500" aria-hidden="true" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle description="Cliquez sur une référence pour ouvrir la fiche de l'intervention.">
            Ordres de travail
          </CardTitle>
        </CardHeader>
        <CardContent className="px-0 pb-0 pt-2">
          {orders.length === 0 ? (
            <EmptyState
              title="Aucune intervention"
              description="Aucune intervention ne correspond aux filtres ou à votre périmètre."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead>
                  <tr className="border-y border-line bg-navy-50/60 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                    <th scope="col" className="px-5 py-2.5">Référence</th>
                    <th scope="col" className="px-5 py-2.5">Intervention</th>
                    <th scope="col" className="px-5 py-2.5">Client / site</th>
                    <th scope="col" className="px-5 py-2.5">Type</th>
                    <th scope="col" className="px-5 py-2.5">Statut</th>
                    <th scope="col" className="px-5 py-2.5">Priorité</th>
                    <th scope="col" className="px-5 py-2.5">Prévue</th>
                    <th scope="col" className="px-5 py-2.5">Responsable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {orders.map((order) => (
                    <tr key={order.id} className="transition hover:bg-navy-50/40">
                      <td className="whitespace-nowrap px-5 py-3">
                        <Link
                          href={`/work-orders/${order.id}`}
                          className="font-mono text-xs font-bold text-brand-700 hover:underline"
                        >
                          {order.reference}
                        </Link>
                      </td>
                      <td className="px-5 py-3">
                        <Link
                          href={`/work-orders/${order.id}`}
                          className="font-semibold text-navy-950 hover:underline"
                        >
                          {order.title}
                        </Link>
                      </td>
                      <td className="px-5 py-3">
                        <p className="text-xs font-medium text-navy-900">{order.siteName}</p>
                        <p className="mt-0.5 text-[10px] text-muted">{order.customerName}</p>
                      </td>
                      <td className="px-5 py-3 text-xs text-muted">
                        {labelFor(WORK_ORDER_TYPE_LABELS, order.type)}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge kind="work-order" value={order.status} />
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge kind="priority" value={order.priority} />
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-muted">
                        {formatDate(order.scheduledDate)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-muted">
                        {order.responsibleName ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <p className="mt-4 text-[10px] leading-5 text-muted">
        Les priorités affichées sont des données de démonstration. Elles ne constituent pas une
        évaluation réglementaire ni une prescription de sécurité.
      </p>
    </>
  );
}
