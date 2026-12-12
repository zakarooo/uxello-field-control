import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpenCheck, GitBranch } from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DefinitionItem,
  EmptyState,
  InlineNotice,
  LinkButton,
  PageHeader,
  StatusBadge,
} from "@/components/ui";
import { FormError } from "@/components/form-fields";
import { WORK_ORDER_TYPE_LABELS, formatDate, labelFor } from "@/lib/labels";
import { createProcedureVersionAction } from "@/server/actions/procedures";
import { requireActor, requirePermission } from "@/server/auth/actor";
import { canAuthorProcedure } from "@/lib/procedure-workflow";
import { PERMISSIONS } from "@/lib/permissions";
import { getProcedureDetail } from "@/server/services/procedures";

export const metadata: Metadata = { title: "Fiche procédure" };

export const dynamic = "force-dynamic";

export default async function ProcedureDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.PROCEDURE_READ);
  const { id } = await params;
  const detail = await getProcedureDetail(actor, id);
  if (!detail) notFound();
  const query = await searchParams;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const canManage = canAuthorProcedure(actor);

  return (
    <>
      <PageHeader
        eyebrow={detail.procedure.reference}
        title={detail.procedure.title}
        description={`${detail.procedure.categoryName ?? "Famille non spécifique"} · ${labelFor(WORK_ORDER_TYPE_LABELS, detail.procedure.interventionType)}`}
        actions={
          <>
            <StatusBadge kind="procedure" value={detail.procedure.status} />
            {canManage ? (
              <>
                <LinkButton href={`/procedures/${detail.procedure.id}/edit`} variant="secondary">
                  Modifier
                </LinkButton>
                <form action={createProcedureVersionAction}>
                  <input type="hidden" name="procedureId" value={detail.procedure.id} />
                  <button
                    type="submit"
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-800"
                  >
                    <GitBranch className="size-4" aria-hidden="true" />
                    Nouvelle version
                  </button>
                </form>
              </>
            ) : null}
          </>
        }
      />

      <FormError message={error} />

      <div className="mb-6">
        <InlineNotice tone="warning" title="Exemple fictif – validation métier requise">
          Les étapes, critères et textes de cette procédure sont fictifs. Ils doivent être validés par
          des experts compétents avant tout usage réel.
        </InlineNotice>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle description="Versions successives. Une version publiée ou archivée est immuable.">
              Versions
            </CardTitle>
            <Badge tone="neutral">{detail.versions.length}</Badge>
          </CardHeader>
          <CardContent className="px-0 pb-0 pt-2">
            {detail.versions.length === 0 ? (
              <EmptyState title="Aucune version" icon={<BookOpenCheck className="size-5" />} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead>
                    <tr className="border-y border-line bg-navy-50/60 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                      <th scope="col" className="px-5 py-2.5">Version</th>
                      <th scope="col" className="px-5 py-2.5">Statut</th>
                      <th scope="col" className="px-5 py-2.5">Application</th>
                      <th scope="col" className="px-5 py-2.5">Étapes</th>
                      <th scope="col" className="px-5 py-2.5">Auteur / validateur</th>
                      <th scope="col" className="px-5 py-2.5">Créée</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {detail.versions.map((version) => (
                      <tr key={version.id} className="transition hover:bg-navy-50/40">
                        <td className="px-5 py-3">
                          <Link
                            href={`/procedures/${detail.procedure.id}/versions/${version.id}`}
                            className="font-mono text-xs font-bold text-brand-700 hover:underline"
                          >
                            v{version.versionNumber}
                          </Link>
                        </td>
                        <td className="px-5 py-3">
                          <StatusBadge kind="procedure" value={version.status} />
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-xs text-muted">
                          {formatDate(version.applicationDate)}
                        </td>
                        <td className="px-5 py-3 text-xs font-semibold text-navy-900">{version.stepCount}</td>
                        <td className="px-5 py-3 text-xs text-muted">
                          {version.authorName ?? "—"} / {version.validatorName ?? "—"}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-xs text-muted">
                          {formatDate(version.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle description="Métadonnées de la procédure.">Informations</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-4">
              <DefinitionItem label="Référence">{detail.procedure.reference}</DefinitionItem>
              <DefinitionItem label="Domaine technique">
                {detail.procedure.technicalDomainName ?? "—"}
              </DefinitionItem>
              <DefinitionItem label="Famille">{detail.procedure.categoryName ?? "—"}</DefinitionItem>
              <DefinitionItem label="Type d'intervention">
                {labelFor(WORK_ORDER_TYPE_LABELS, detail.procedure.interventionType)}
              </DefinitionItem>
              <DefinitionItem label="Statut">{detail.procedure.status}</DefinitionItem>
              <DefinitionItem label="Créée le">{formatDate(detail.procedure.createdAt)}</DefinitionItem>
              <DefinitionItem label="Dernière mise à jour">{formatDate(detail.procedure.updatedAt)}</DefinitionItem>
            </dl>
            {canManage ? (
              <LinkButton href="/procedures/categories" variant="secondary" size="sm" className="mt-5">
                Gérer les familles
              </LinkButton>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
