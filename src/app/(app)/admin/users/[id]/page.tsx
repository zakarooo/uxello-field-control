import type { Metadata } from "next";
import { KeyRound } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  InlineNotice,
  PageHeader,
} from "@/components/ui";
import { FormActions, FormError, SuccessNotice, TextField } from "@/components/form-fields";
import { UserAccountFields } from "@/components/admin/user-account-form";
import { PERMISSIONS } from "@/lib/permissions";
import { resetUserPasswordAction, updateUserAction } from "@/server/actions/admin-users";
import { requireActor, requirePermission } from "@/server/auth/actor";
import { getManagedUser, getUserAdminOptions } from "@/server/services/user-admin";

export const metadata: Metadata = { title: "Modifier un utilisateur" };

export const dynamic = "force-dynamic";

export default async function EditAdminUserPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.ADMIN_MANAGE);
  const { id } = await params;
  const query = await searchParams;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const success = Array.isArray(query.success) ? query.success[0] : query.success;
  const [user, options] = await Promise.all([
    getManagedUser(actor, id),
    getUserAdminOptions(actor),
  ]);
  const isSelf = user.id === actor.userId;

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title={user.name}
        description={`${user.email} · ${user.status === "active" ? "Compte actif" : "Compte suspendu"}`}
      />

      {isSelf ? (
        <div className="mb-6">
          <InlineNotice tone="warning" title="Compte courant">
            Vous ne pouvez ni désactiver votre propre compte ni retirer votre propre rôle
            administrateur. Une réinitialisation de votre mot de passe vous déconnectera.
          </InlineNotice>
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle description="Rôles, statut et périmètre de sites.">
              Compte et permissions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <FormError message={error} />
            <SuccessNotice message={success} />
            <form action={updateUserAction}>
              <input type="hidden" name="userId" value={user.id} />
              <UserAccountFields options={options} user={user} mode="update" />
              <FormActions cancelHref="/admin" submitLabel="Enregistrer les modifications" />
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle description="Déconnecte toutes les sessions du compte.">
              Réinitialiser le mot de passe
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form action={resetUserPasswordAction} className="space-y-3">
              <input type="hidden" name="userId" value={user.id} />
              <TextField
                label="Nouveau mot de passe *"
                name="password"
                type="password"
                required
                hint="10 caractères minimum. Toutes les sessions seront invalidées."
              />
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-sm font-semibold text-navy-900 hover:bg-navy-50"
              >
                <KeyRound className="size-4" aria-hidden="true" />
                Réinitialiser
              </button>
            </form>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
