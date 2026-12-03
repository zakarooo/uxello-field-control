import Link from "next/link";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { Button, Card, Field, Select } from "@/components/ui";
import { ACTIVITY_OPTIONS, PERIOD_OPTIONS, type DashboardFilters } from "@/lib/filters";

export function DashboardFilters({
  filters,
  options,
  action = "/dashboard",
}: {
  filters: DashboardFilters;
  options: {
    sites: Array<{ id: string; name: string; customerName: string }>;
    customers: Array<{ id: string; name: string }>;
    responsibles: Array<{ id: string; name: string }>;
  };
  action?: string;
}) {
  return (
    <Card className="mb-6">
      <form action={action} method="get" className="p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-navy-800">
          <SlidersHorizontal className="size-4 text-brand-600" aria-hidden="true" />
          Filtres du tableau de bord
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <Field label="Période" htmlFor="filter-period">
            <Select id="filter-period" name="period" defaultValue={filters.period}>
              {PERIOD_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Client" htmlFor="filter-customer">
            <Select id="filter-customer" name="customer" defaultValue={filters.customerId ?? ""}>
              <option value="">Tous les clients</option>
              {options.customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Site" htmlFor="filter-site">
            <Select id="filter-site" name="site" defaultValue={filters.siteId ?? ""}>
              <option value="">Tous les sites</option>
              {options.sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.customerName} — {site.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Activité" htmlFor="filter-activity">
            <Select id="filter-activity" name="activity" defaultValue={filters.activity ?? ""}>
              <option value="">Toutes les activités</option>
              {ACTIVITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Responsable" htmlFor="filter-responsible">
            <Select id="filter-responsible" name="responsible" defaultValue={filters.responsibleId ?? ""}>
              <option value="">Tous les responsables</option>
              {options.responsibles.map((responsible) => (
                <option key={responsible.id} value={responsible.id}>
                  {responsible.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button type="submit" size="sm">
            Appliquer les filtres
          </Button>
          <Link
            href={action}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-muted transition hover:bg-navy-50 hover:text-ink"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Réinitialiser
          </Link>
        </div>
      </form>
    </Card>
  );
}
