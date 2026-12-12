import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Building2, Mail, MapPin, Phone, Plus, UserRound } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DefinitionItem,
  EmptyState,
  LinkButton,
  PageHeader,
} from "@/components/ui";
import { FormError } from "@/components/form-fields";
import { PERMISSIONS } from "@/lib/permissions";
import { can, requireActor, requireAnyPermission } from "@/server/auth/actor";
import { createContactAction } from "@/server/actions/catalog";
import { getCustomerDetail } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Fiche client" };

export const dynamic = "force-dynamic";

export default async function CustomerDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requireAnyPermission(actor, [PERMISSIONS.CUSTOMER_READ, PERMISSIONS.SITE_READ]);
  const { id } = await params;
  const detail = await getCustomerDetail(actor, id);
  if (!detail) notFound();
  const query = await searchParams;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const canManageCustomer = can(actor, PERMISSIONS.CUSTOMER_MANAGE);
  const canManageSites = can(actor, PERMISSIONS.SITE_MANAGE);

  return (
    <>
      <PageHeader
        eyebrow={detail.customer.code}
        title={detail.customer.name}
        description="Fiche client, sites rattachés et contacts."
        actions={
          <>
            <Badge tone="neutral">{detail.sites.length} site(s)</Badge>
            {canManageSites ? (
              <LinkButton href={`/sites/new?customer=${detail.customer.id}`} variant="secondary">
                Ajouter un site
              </LinkButton>
            ) : null}
            {canManageCustomer ? <LinkButton href={`/clients/${detail.customer.id}/edit`}>Modifier</LinkButton> : null}
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,1fr)]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle description="Coordonnées et rattachement.">Informations client</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 sm:grid-cols-2">
                <DefinitionItem label="Code client">{detail.customer.code}</DefinitionItem>
                <DefinitionItem label="Entité">{detail.customer.businessUnitName ?? "Non affectée"}</DefinitionItem>
                <DefinitionItem label="E-mail">
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="size-3.5 text-brand-600" aria-hidden="true" />
                    {detail.customer.contactEmail ?? "—"}
                  </span>
                </DefinitionItem>
                <DefinitionItem label="Téléphone">
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="size-3.5 text-brand-600" aria-hidden="true" />
                    {detail.customer.contactPhone ?? "—"}
                  </span>
                </DefinitionItem>
                <DefinitionItem label="Adresse">
                  <span className="inline-flex items-start gap-1.5">
                    <MapPin className="mt-0.5 size-3.5 shrink-0 text-brand-600" aria-hidden="true" />
                    {detail.customer.address ?? "—"}
                  </span>
                </DefinitionItem>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle description="Sites visibles dans votre périmètre.">Sites</CardTitle>
              <Badge tone="neutral">{detail.sites.length}</Badge>
            </CardHeader>
            <CardContent className="px-0 pb-0 pt-2">
              {detail.sites.length === 0 ? (
                <EmptyState title="Aucun site rattaché" icon={<Building2 className="size-5" />} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left text-sm">
                    <thead>
                      <tr className="border-y border-line bg-navy-50/60 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                        <th scope="col" className="px-5 py-2.5">Site</th>
                        <th scope="col" className="px-5 py-2.5">Ville</th>
                        <th scope="col" className="px-5 py-2.5 text-right">Équipements</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {detail.sites.map((site) => (
                        <tr key={site.id} className="transition hover:bg-navy-50/40">
                          <td className="px-5 py-3">
                            <Link href={`/sites/${site.id}`} className="font-semibold text-brand-700 hover:underline">
                              {site.name}
                            </Link>
                            <p className="mt-0.5 font-mono text-[10px] text-muted">{site.code}</p>
                          </td>
                          <td className="px-5 py-3 text-muted">{site.city ?? "—"}</td>
                          <td className="px-5 py-3 text-right font-semibold text-navy-900">{site.equipmentCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle description="Contacts opérationnels du client.">Contacts</CardTitle>
              <Badge tone="neutral">{detail.contacts.length}</Badge>
            </CardHeader>
            <CardContent className="pt-3">
              {detail.contacts.length === 0 ? (
                <p className="text-sm text-muted">Aucun contact enregistré.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {detail.contacts.map((contact) => (
                    <li key={contact.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-navy-50 text-navy-600">
                        <UserRound className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-navy-950">
                          {contact.firstName} {contact.lastName}
                        </p>
                        <p className="text-xs text-muted">{contact.role ?? "—"}</p>
                        <p className="mt-0.5 truncate text-xs text-muted">
                          {contact.email ?? "—"} · {contact.phone ?? "—"}
                        </p>
                        {contact.siteName ? <p className="text-[10px] text-muted">{contact.siteName}</p> : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {canManageCustomer ? (
                <details className="mt-4 rounded-lg border border-line bg-navy-50/40 p-3">
                  <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-navy-900">
                    <Plus className="size-3.5" aria-hidden="true" />
                    Ajouter un contact
                  </summary>
                  <div className="mt-3">
                    <FormError message={error} />
                    <form action={createContactAction} className="space-y-3">
                      <input type="hidden" name="customerId" value={detail.customer.id} />
                      <input type="hidden" name="returnTo" value={`/clients/${detail.customer.id}`} />
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input name="firstName" required placeholder="Prénom *" className="h-10 rounded-lg border border-line bg-white px-3 text-sm" />
                        <input name="lastName" required placeholder="Nom *" className="h-10 rounded-lg border border-line bg-white px-3 text-sm" />
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input name="role" placeholder="Fonction" className="h-10 rounded-lg border border-line bg-white px-3 text-sm" />
                        <input name="phone" placeholder="Téléphone" className="h-10 rounded-lg border border-line bg-white px-3 text-sm" />
                      </div>
                      <input name="email" type="email" placeholder="E-mail" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
                      <select name="siteId" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm">
                        <option value="">Tous les sites</option>
                        {detail.sites.map((site) => (
                          <option key={site.id} value={site.id}>{site.name}</option>
                        ))}
                      </select>
                      <Button type="submit" size="sm">Ajouter le contact</Button>
                    </form>
                  </div>
                </details>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
