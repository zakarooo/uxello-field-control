import type { Metadata } from "next";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  InlineNotice,
  PageHeader,
} from "@/components/ui";
import { FormActions, FormError } from "@/components/form-fields";
import { UserAccountFields } from "@/components/admin/user-account-form";
import { PERMISSIONS } from "@/lib/permissions";
import { createUserAction } from "@/server/actions/admin-users";
import { requireActor, requirePermission } from "@/server/auth/actor";
import { getUserAdminOptions } from "@/server/services/user-admin";

export const metadata: Metadata = { title: "Nouvel utilisateur" };

export const dynamic = "force-dynamic";

export default async function NewAdminUserPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.ADMIN_MANAGE);
  const params = await searchParams;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;
  const options = await getUserAdminOptions(actor);

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Nouvel utilisateur"
        description="Créez un compte local rattaché à votre organisation, avec ses rôles et son périmètre de sites."
      />

      <div className="mb-6">
        <InlineNotice tone="info" title="Compte local">
          Le mot de passe temporaire n&apos;est jamais affiché après création. Transmettez-le par un
          canal sécurisé et demandez sa réinitialisation en cas de doute.
        </InlineNotice>
      </div>

      <Card className="max-w-4xl">
        <CardHeader>
          <CardTitle description="Les champs marqués d'un astérisque sont obligatoires.">
            Identité et accès
          </CardTitle>
        </CardHeader>
        <CardContent>
          <FormError message={error} />
          <form action={createUserAction}>
            <UserAccountFields options={options} mode="create" />
            <FormActions cancelHref="/admin" submitLabel="Créer l'utilisateur" />
          </form>
        </CardContent>
      </Card>
    </>
  );
}
