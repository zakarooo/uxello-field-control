import Link from "next/link";
import { RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { Button, Card, Field, Input, Select } from "@/components/ui";

export type FilterOption = { value: string; label: string };

export function ListFilterBar({
  action,
  searchValue,
  searchPlaceholder = "Rechercher…",
  fields = [],
  resetHref,
}: {
  action: string;
  searchValue?: string;
  searchPlaceholder?: string;
  fields?: Array<{
    name: string;
    label: string;
    value?: string;
    options: FilterOption[];
  }>;
  resetHref: string;
}) {
  return (
    <Card className="mb-6">
      <form action={action} method="get" className="p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-navy-800">
          <SlidersHorizontal className="size-4 text-brand-600" aria-hidden="true" />
          Recherche et filtres
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <Field label="Recherche" htmlFor="filter-q" className={fields.length < 3 ? "sm:col-span-2" : undefined}>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                id="filter-q"
                name="q"
                defaultValue={searchValue ?? ""}
                placeholder={searchPlaceholder}
                className="pl-9"
              />
            </div>
          </Field>

          {fields.map((field) => (
            <Field key={field.name} label={field.label} htmlFor={`filter-${field.name}`}>
              <Select
                id={`filter-${field.name}`}
                name={field.name}
                defaultValue={field.value ?? ""}
              >
                {field.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button type="submit" size="sm">
            Appliquer
          </Button>
          <Link
            href={resetHref}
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
