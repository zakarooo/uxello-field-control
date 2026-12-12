import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenCheck, FileCheck2 } from "lucide-react";
import { ListFilterBar } from "@/components/list-filter-bar";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  InlineNotice,
  LinkButton,
  PageHeader,
  StatusBadge,
} from "@/components/ui";
import { parseListFilters } from "@/lib/filters";
import {
  PROCEDURE_STATUS_LABELS,
  WORK_ORDER_TYPE_LABELS,
  formatDate,
  labelFor,
} from "@/lib/labels";
import { PERMISSIONS } from "@/lib/permissions";
import { can, requireActor, requirePermission } from "@/server/auth/actor";
import { canAuthorProcedure } from "@/lib/procedure-workflow";
import { getProceduresList } from "@/server/services/portfolio";

export const metadata: Metadata = {
  title: "Procédures",
};

export const dynamic = "force-dynamic";

export default async function ProceduresPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.PROCEDURE_READ);
  const filters = parseListFilters(await searchParams);
  const procedures = await getProceduresList(actor, filters);

  return (
    <>
      <PageHeader
        eyebrow="Référentiel métier"
        title="Bibliothèque des procédures"
        description="Procédures et modes opératoires versionnés. Une version publiée est immuable : toute évolution crée une nouvelle version."
        actions={
          <>
            <Badge tone="neutral">{procedures.length} procédure(s)</Badge>
            {canAuthorProcedure(actor) ? (
              <LinkButton href="/procedures/new">Nouvelle procédure</LinkButton>
            ) : null}
            {can(actor, PERMISSIONS.PROCEDURE_MANAGE) ? (
              <LinkButton href="/procedures/categories" variant="secondary">
                Familles
              </LinkButton>
            ) : null}
          </>
        }
      />

      <div className="mb-6">
        <InlineNotice tone="warning" title="Exemple fictif – validation métier requise">
          Les procédures, étapes et critères présentés sont fictifs. Ils ne constituent pas des
          documents réglementaires et doivent être validés par des experts compétents avant tout
          usage réel.
        </InlineNotice>
      </div>

      <ListFilterBar
        action="/procedures"
        searchValue={filters.q ?? undefined}
        searchPlaceholder="Référence ou titre de procédure…"
        resetHref="/procedures"
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Procédures listées</p>
              <p className="mt-1 text-2xl font-bold text-navy-950">{procedures.length}</p>
            </div>
            <BookOpenCheck className="size-5 text-brand-600" aria-hidden="true" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Versions publiées</p>
              <p className="mt-1 text-2xl font-bold text-navy-950">
                {procedures.filter((procedure) => procedure.versionNumber !== null).length}
              </p>
            </div>
            <FileCheck2 className="size-5 text-success-600" aria-hidden="true" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle description="Version applicable et statut de publication.">
            Référentiel
          </CardTitle>
        </CardHeader>
        <CardContent className="px-0 pb-0 pt-2">
          {procedures.length === 0 ? (
            <EmptyState
              title="Aucune procédure"
              description="Aucune procédure ne correspond à la recherche."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-left text-sm">
                <thead>
                  <tr className="border-y border-line bg-navy-50/60 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                    <th scope="col" className="px-5 py-2.5">Référence</th>
                    <th scope="col" className="px-5 py-2.5">Titre</th>
                    <th scope="col" className="px-5 py-2.5">Famille</th>
                    <th scope="col" className="px-5 py-2.5">Type d&apos;intervention</th>
                    <th scope="col" className="px-5 py-2.5">Version</th>
                    <th scope="col" className="px-5 py-2.5">Application</th>
                    <th scope="col" className="px-5 py-2.5">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {procedures.map((procedure) => (
                    <tr key={procedure.id} className="transition hover:bg-navy-50/40">
                      <td className="whitespace-nowrap px-5 py-3">
                        <Link
                          href={`/procedures/${procedure.id}`}
                          className="font-mono text-xs font-bold text-brand-700 hover:underline"
                        >
                          {procedure.reference}
                        </Link>
                      </td>
                      <td className="px-5 py-3">
                        <Link href={`/procedures/${procedure.id}`} className="font-semibold text-navy-950 hover:underline">
                          {procedure.title}
                        </Link>
                        <p className="mt-0.5 text-[10px] text-warning-700">
                          Exemple fictif – validation métier requise
                        </p>
                      </td>
                      <td className="px-5 py-3 text-xs text-muted">{procedure.categoryName ?? "—"}</td>
                      <td className="px-5 py-3 text-xs text-muted">
                        {labelFor(WORK_ORDER_TYPE_LABELS, procedure.interventionType)}
                      </td>
                      <td className="px-5 py-3 text-xs font-semibold text-navy-900">
                        {procedure.versionNumber ? `v${procedure.versionNumber}` : "—"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-muted">
                        {formatDate(procedure.applicationDate)}
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge kind="procedure" value={procedure.status} />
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
        Statuts possibles : {Object.values(PROCEDURE_STATUS_LABELS).join(" · ")}. Les versions
        antérieures ne sont jamais écrasées.
      </p>
    </>
  );
}
