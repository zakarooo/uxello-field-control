import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  InlineNotice,
  PageHeader,
  StatusBadge,
} from "@/components/ui";
import { FormError } from "@/components/form-fields";
import { formatDateTime } from "@/lib/labels";
import { AUTHORIZATION_OPERATION_LABELS, labelFor } from "@/lib/labels";
import { PERMISSIONS } from "@/lib/permissions";
import { can, requireActor, requirePermission } from "@/server/auth/actor";
import { decideAuthorizationAction, restoreAuthorizationAction } from "@/server/actions/quality";
import { getAuthorizationList } from "@/server/services/quality";

export const metadata: Metadata = { title: "Autorisations" };

export const dynamic = "force-dynamic";

export default async function AuthorizationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.AUTHORIZATION_READ);
  const query = await searchParams;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const authorizations = await getAuthorizationList(actor);
  const canApprove = can(actor, PERMISSIONS.AUTHORIZATION_APPROVE);
  const requested = authorizations.filter((authorization) => authorization.status === "requested").length;
  const active = authorizations.filter((authorization) => authorization.status === "active").length;

  return (
    <>
      <PageHeader
        eyebrow="Qualité et sécurité"
        title="Autorisations et points d'arrêt"
        description="Opérations sensibles : neutralisation, inhibition, mise hors service, essais et remise en service."
        actions={
          <>
            <Badge tone="warning">{requested} demande(s)</Badge>
            <Badge tone="success">{active} active(s)</Badge>
          </>
        }
      />

      <FormError message={error} />
      <div className="mb-4">
        <InlineNotice tone="warning" title="Règle de sécurité">
          Une autorisation ne remplace pas une analyse de risque. Les mesures compensatoires et la
          preuve de remise en service sont obligatoires pour les opérations sensibles.
        </InlineNotice>
      </div>

      <Card>
        <CardHeader>
          <CardTitle description="Autorisations visibles dans votre périmètre.">Registre</CardTitle>
        </CardHeader>
        <CardContent className="px-0 pb-0 pt-2">
          {authorizations.length === 0 ? (
            <EmptyState title="Aucune autorisation" icon={<ShieldCheck className="size-5" />} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1080px] text-left text-sm">
                <thead>
                  <tr className="border-y border-line bg-navy-50/60 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                    <th scope="col" className="px-5 py-2.5">Opération</th>
                    <th scope="col" className="px-5 py-2.5">Intervention</th>
                    <th scope="col" className="px-5 py-2.5">Équipement</th>
                    <th scope="col" className="px-5 py-2.5">Validité</th>
                    <th scope="col" className="px-5 py-2.5">Demandeur / approbateur</th>
                    <th scope="col" className="px-5 py-2.5">Statut</th>
                    <th scope="col" className="px-5 py-2.5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {authorizations.map((authorization) => (
                    <tr key={authorization.id} className="align-top transition hover:bg-navy-50/40">
                      <td className="px-5 py-3">
                        <p className="font-semibold text-navy-950">
                          {labelFor(AUTHORIZATION_OPERATION_LABELS, authorization.operationType)}
                        </p>
                        <p className="mt-1 max-w-xs text-xs leading-5 text-muted">{authorization.justification}</p>
                      </td>
                      <td className="px-5 py-3">
                        <Link href={`/work-orders/${authorization.workOrderId}`} className="text-xs font-semibold text-brand-700 hover:underline">
                          {authorization.workOrderReference}
                        </Link>
                        <p className="mt-0.5 text-[10px] text-muted">{authorization.siteName}</p>
                      </td>
                      <td className="px-5 py-3 font-mono text-[11px] text-muted">
                        {authorization.equipmentRef ?? "—"}
                      </td>
                      <td className="px-5 py-3 text-xs text-muted">
                        <p>Début : {formatDateTime(authorization.startsAt)}</p>
                        <p>Fin : {formatDateTime(authorization.endsAt)}</p>
                      </td>
                      <td className="px-5 py-3 text-xs text-muted">
                        <p>{authorization.requestedByName ?? "—"}</p>
                        <p>{authorization.authorizedByName ?? "—"}</p>
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge kind="authorization" value={authorization.status} />
                      </td>
                      <td className="px-5 py-3">
                        {canApprove && authorization.status === "requested" ? (
                          <div className="flex flex-wrap gap-1.5">
                            <form action={decideAuthorizationAction}>
                              <input type="hidden" name="authorizationId" value={authorization.id} />
                              <input type="hidden" name="decision" value="approved" />
                              <Button type="submit" size="sm">Approuver</Button>
                            </form>
                            <form action={decideAuthorizationAction}>
                              <input type="hidden" name="authorizationId" value={authorization.id} />
                              <input type="hidden" name="decision" value="rejected" />
                              <Button type="submit" size="sm" variant="secondary">Refuser</Button>
                            </form>
                          </div>
                        ) : null}
                        {canApprove && authorization.status === "active" ? (
                          <form action={restoreAuthorizationAction} className="space-y-1.5">
                            <input type="hidden" name="authorizationId" value={authorization.id} />
                            <input name="restorationProof" required placeholder="Preuve de remise en service *" className="h-8 w-56 rounded-lg border border-line bg-white px-2 text-[11px]" />
                            <Button type="submit" size="sm" variant="secondary">Remettre en service</Button>
                          </form>
                        ) : null}
                        {authorization.status === "restored" ? (
                          <p className="max-w-xs text-[10px] leading-4 text-success-700">
                            Remise en service : {authorization.restorationProof}
                          </p>
                        ) : null}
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
