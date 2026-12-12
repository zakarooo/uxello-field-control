import type { Metadata } from "next";
import Link from "next/link";
import { History, ShieldCheck, UserCog, Users } from "lucide-react";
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
} from "@/components/ui";
import { SuccessNotice } from "@/components/form-fields";
import { ROLE_LABELS, formatDateTime } from "@/lib/labels";
import { PERMISSIONS } from "@/lib/permissions";
import { requireActor, requirePermission } from "@/server/auth/actor";
import { getAdminOverview } from "@/server/services/portfolio";

export const metadata: Metadata = {
  title: "Administration",
};

export const dynamic = "force-dynamic";

const auditActionLabels: Record<string, string> = {
  create: "Création",
  update: "Modification",
  delete: "Suppression",
  login: "Connexion",
  login_failed: "Échec de connexion",
  logout: "Déconnexion",
  validate: "Validation",
  authorize: "Autorisation",
  sync: "Synchronisation",
  generate: "Génération",
  download: "Téléchargement",
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.ADMIN_MANAGE);
  const params = await searchParams;
  const success = Array.isArray(params.success) ? params.success[0] : params.success;
  const overview = await getAdminOverview(actor);

  return (
    <>
      <PageHeader
        eyebrow="Organisation"
        title="Administration"
        description="Comptes, rôles, permissions et journal d'audit de l'organisation de démonstration."
        actions={
          <>
            <Badge tone="dark">Accès administrateur</Badge>
            <LinkButton href="/admin/users/new">Nouvel utilisateur</LinkButton>
          </>
        }
      />

      <SuccessNotice message={success} />

      <div className="mb-6">
        <InlineNotice tone="info" title="Journal d'audit append-only">
          Les entrées d&apos;audit ne peuvent être ni modifiées ni supprimées depuis l&apos;interface.
          Le rôle applicatif PostgreSQL ne dispose que des droits de lecture et d&apos;insertion sur
          cette table.
        </InlineNotice>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Utilisateurs</p>
              <p className="mt-1 text-2xl font-bold text-navy-950">{overview.users.length}</p>
            </div>
            <Users className="size-5 text-brand-600" aria-hidden="true" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Rôles</p>
              <p className="mt-1 text-2xl font-bold text-navy-950">{overview.roles.length}</p>
            </div>
            <ShieldCheck className="size-5 text-success-600" aria-hidden="true" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Entrées d&apos;audit</p>
              <p className="mt-1 text-2xl font-bold text-navy-950">{overview.audit.length}</p>
            </div>
            <History className="size-5 text-purple-600" aria-hidden="true" />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle description="Rôles et entités d'appartenance.">Utilisateurs</CardTitle>
          </CardHeader>
          <CardContent className="px-0 pb-0 pt-2">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="border-y border-line bg-navy-50/60 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                    <th scope="col" className="px-5 py-2.5">Utilisateur</th>
                    <th scope="col" className="px-5 py-2.5">Rôle(s)</th>
                    <th scope="col" className="px-5 py-2.5">Entité</th>
                    <th scope="col" className="px-5 py-2.5">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {overview.users.map((user) => (
                    <tr key={user.id} className="transition hover:bg-navy-50/40">
                      <td className="px-5 py-3">
                        <Link
                          href={`/admin/users/${user.id}`}
                          className="font-semibold text-navy-950 hover:underline"
                        >
                          {user.name}
                        </Link>
                        <p className="mt-0.5 text-xs text-muted">{user.email}</p>
                        <p className="mt-0.5 text-[10px] text-muted">{user.jobTitle ?? "—"}</p>
                      </td>
                      <td className="px-5 py-3 text-xs text-navy-900">{user.roles}</td>
                      <td className="px-5 py-3 text-xs text-muted">{user.businessUnits}</td>
                      <td className="px-5 py-3">
                        <Badge tone={user.status === "active" ? "success" : "neutral"}>
                          {user.status === "active"
                            ? "Actif"
                            : user.status === "suspended"
                              ? "Suspendu"
                              : user.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle description="Nombre de permissions et d'utilisateurs par rôle.">
              Rôles et permissions
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-3">
            <ul className="divide-y divide-line">
              {overview.roles.map((role) => (
                <li key={role.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div>
                    <p className="text-sm font-semibold text-navy-950">
                      {ROLE_LABELS[role.code] ?? role.name}
                    </p>
                    <p className="mt-0.5 text-[10px] text-muted">{role.description}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Badge tone="info">{role.permissionCount} perm.</Badge>
                    <Badge tone="neutral">
                      <UserCog className="size-3" aria-hidden="true" />
                      {role.userCount}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle description="20 dernières entrées, tous acteurs confondus.">
            Journal d&apos;audit récent
          </CardTitle>
        </CardHeader>
        <CardContent className="px-0 pb-0 pt-2">
          {overview.audit.length === 0 ? (
            <EmptyState
              title="Aucune entrée d'audit"
              description="Les connexions et actions sensibles apparaîtront ici."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-y border-line bg-navy-50/60 text-[10px] font-bold uppercase tracking-[0.1em] text-muted">
                    <th scope="col" className="px-5 py-2.5">Horodatage</th>
                    <th scope="col" className="px-5 py-2.5">Action</th>
                    <th scope="col" className="px-5 py-2.5">Objet</th>
                    <th scope="col" className="px-5 py-2.5">Acteur</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {overview.audit.map((entry) => (
                    <tr key={entry.id} className="transition hover:bg-navy-50/40">
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-[11px] text-muted">
                        {formatDateTime(entry.createdAt)}
                      </td>
                      <td className="px-5 py-3">
                        <Badge tone={entry.action === "login_failed" ? "danger" : "info"}>
                          {auditActionLabels[entry.action] ?? entry.action}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-xs text-muted">
                        {entry.entityType}
                        {entry.entityId ? ` · ${entry.entityId}` : ""}
                      </td>
                      <td className="px-5 py-3 text-xs text-navy-900">
                        {entry.actorName ?? "Système / inconnu"}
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
