import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Boxes, Building2, Layers, MapPin, Plus, UserRound } from "lucide-react";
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
  StatusBadge,
} from "@/components/ui";
import { FormError } from "@/components/form-fields";
import { PERMISSIONS } from "@/lib/permissions";
import { can, requireActor, requirePermission } from "@/server/auth/actor";
import { createBuildingAction, createContactAction, createZoneAction } from "@/server/actions/catalog";
import { getSiteDetail } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Fiche site" };

export const dynamic = "force-dynamic";

export default async function SiteDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.SITE_READ);
  const { id } = await params;
  const detail = await getSiteDetail(actor, id);
  if (!detail) notFound();
  const query = await searchParams;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const canManageSite = can(actor, PERMISSIONS.SITE_MANAGE);
  const canManageEquipment = can(actor, PERMISSIONS.EQUIPMENT_MANAGE);
  const canManageCustomer = can(actor, PERMISSIONS.CUSTOMER_MANAGE);

  return (
    <>
      <PageHeader
        eyebrow={detail.site.code}
        title={detail.site.name}
        description={`${detail.site.customerName} · ${detail.site.city ?? "Ville non renseignée"}`}
        actions={
          <>
            <Badge tone="neutral">{detail.equipment.length} équipement(s)</Badge>
            {canManageEquipment ? (
              <LinkButton href={`/equipment/new?site=${detail.site.id}`} variant="secondary">
                Ajouter un équipement
              </LinkButton>
            ) : null}
            {canManageSite ? <LinkButton href={`/sites/${detail.site.id}/edit`}>Modifier le site</LinkButton> : null}
          </>
        }
      />

      <FormError message={error} />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,1fr)]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle description="Localisation et consignes d'accès.">Informations du site</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 sm:grid-cols-2">
                <DefinitionItem label="Client">
                  <Link href={`/clients/${detail.site.customerId}`} className="text-brand-700 hover:underline">
                    {detail.site.customerName}
                  </Link>
                </DefinitionItem>
                <DefinitionItem label="Entité">{detail.site.businessUnitName ?? "—"}</DefinitionItem>
                <DefinitionItem label="Adresse">{detail.site.address ?? "—"}</DefinitionItem>
                <DefinitionItem label="Ville">
                  {detail.site.postalCode ? `${detail.site.postalCode} ` : ""}
                  {detail.site.city ?? "—"}
                </DefinitionItem>
                <DefinitionItem label="Accès">
                  <span className="inline-flex items-start gap-1.5">
                    <MapPin className="mt-0.5 size-3.5 shrink-0 text-brand-600" aria-hidden="true" />
                    {detail.site.accessNotes ?? "Aucune consigne renseignée."}
                  </span>
                </DefinitionItem>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle description="Bâtiments et zones techniques du site.">Bâtiments et zones</CardTitle>
              <Badge tone="neutral">{detail.buildings.length} bâtiment(s)</Badge>
            </CardHeader>
            <CardContent className="pt-3">
              {detail.buildings.length === 0 ? (
                <EmptyState title="Aucun bâtiment" icon={<Building2 className="size-5" />} />
              ) : (
                <ul className="space-y-3">
                  {detail.buildings.map((building) => (
                    <li key={building.id} className="rounded-lg border border-line p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-navy-950">{building.name}</p>
                          <p className="font-mono text-[10px] text-muted">
                            {building.code} · {building.levels ?? "—"} niveau(x)
                          </p>
                        </div>
                        <Layers className="size-4 text-navy-400" aria-hidden="true" />
                      </div>
                      {building.zones.length > 0 ? (
                        <ul className="mt-2 flex flex-wrap gap-1.5">
                          {building.zones.map((zone) => (
                            <li key={zone.id}>
                              <Badge tone="info">{zone.name}</Badge>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-xs text-muted">Aucune zone.</p>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {canManageSite ? (
                <div className="mt-4 grid gap-3 lg:grid-cols-2">
                  <details className="rounded-lg border border-line bg-navy-50/40 p-3">
                    <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-navy-900">
                      <Plus className="size-3.5" aria-hidden="true" />
                      Ajouter un bâtiment
                    </summary>
                    <form action={createBuildingAction} className="mt-3 space-y-2">
                      <input type="hidden" name="siteId" value={detail.site.id} />
                      <input name="name" required placeholder="Nom du bâtiment *" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
                      <div className="grid grid-cols-2 gap-2">
                        <input name="code" required placeholder="Code *" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
                        <input name="levels" type="number" min="0" placeholder="Niveaux" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
                      </div>
                      <Button type="submit" size="sm">Ajouter</Button>
                    </form>
                  </details>

                  <details className="rounded-lg border border-line bg-navy-50/40 p-3">
                    <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-navy-900">
                      <Plus className="size-3.5" aria-hidden="true" />
                      Ajouter une zone
                    </summary>
                    <form action={createZoneAction} className="mt-3 space-y-2">
                      <input type="hidden" name="siteId" value={detail.site.id} />
                      <select name="buildingId" required className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm">
                        <option value="">Bâtiment *</option>
                        {detail.buildings.map((building) => (
                          <option key={building.id} value={building.id}>{building.name}</option>
                        ))}
                      </select>
                      <input name="name" required placeholder="Nom de la zone *" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
                      <div className="grid grid-cols-2 gap-2">
                        <input name="code" required placeholder="Code *" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
                        <input name="zoneType" placeholder="Type" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
                      </div>
                      <Button type="submit" size="sm">Ajouter</Button>
                    </form>
                  </details>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle description="Équipements implantés sur ce site.">Équipements</CardTitle>
              <Badge tone="neutral">{detail.equipment.length}</Badge>
            </CardHeader>
            <CardContent className="px-0 pb-0 pt-2">
              {detail.equipment.length === 0 ? (
                <EmptyState title="Aucun équipement" icon={<Boxes className="size-5" />} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left text-sm">
                    <thead>
                      <tr className="border-y border-line bg-navy-50/60 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                        <th scope="col" className="px-5 py-2.5">Référence</th>
                        <th scope="col" className="px-5 py-2.5">Famille</th>
                        <th scope="col" className="px-5 py-2.5">Localisation</th>
                        <th scope="col" className="px-5 py-2.5">État</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {detail.equipment.map((item) => (
                        <tr key={item.id} className="transition hover:bg-navy-50/40">
                          <td className="px-5 py-3">
                            <Link href={`/equipment/${item.id}`} className="font-mono text-xs font-bold text-brand-700 hover:underline">
                              {item.internalRef}
                            </Link>
                          </td>
                          <td className="px-5 py-3 text-xs text-muted">{item.categoryName}</td>
                          <td className="px-5 py-3 text-xs text-muted">{item.locationNote ?? "—"}</td>
                          <td className="px-5 py-3">
                            <StatusBadge kind="equipment" value={item.status} />
                          </td>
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
              <CardTitle description="Contacts rattachés à ce site.">Contacts du site</CardTitle>
              <Badge tone="neutral">{detail.contacts.length}</Badge>
            </CardHeader>
            <CardContent className="pt-3">
              {detail.contacts.length === 0 ? (
                <p className="text-sm text-muted">Aucun contact spécifique.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {detail.contacts.map((contact) => (
                    <li key={contact.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-navy-50 text-navy-600">
                        <UserRound className="size-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-navy-950">{contact.firstName} {contact.lastName}</p>
                        <p className="text-xs text-muted">{contact.role ?? "—"}</p>
                        <p className="mt-0.5 text-xs text-muted">{contact.email ?? "—"} · {contact.phone ?? "—"}</p>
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
                  <form action={createContactAction} className="mt-3 space-y-2">
                    <input type="hidden" name="customerId" value={detail.site.customerId} />
                    <input type="hidden" name="siteId" value={detail.site.id} />
                    <input type="hidden" name="returnTo" value={`/sites/${detail.site.id}`} />
                    <div className="grid grid-cols-2 gap-2">
                      <input name="firstName" required placeholder="Prénom *" className="h-10 rounded-lg border border-line bg-white px-3 text-sm" />
                      <input name="lastName" required placeholder="Nom *" className="h-10 rounded-lg border border-line bg-white px-3 text-sm" />
                    </div>
                    <input name="role" placeholder="Fonction" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
                    <input name="email" type="email" placeholder="E-mail" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
                    <input name="phone" placeholder="Téléphone" className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm" />
                    <Button type="submit" size="sm">Ajouter le contact</Button>
                  </form>
                </details>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
