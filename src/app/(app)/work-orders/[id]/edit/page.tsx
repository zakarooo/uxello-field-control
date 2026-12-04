import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui";
import { FormActions, FormError, SelectField, TextAreaField, TextField } from "@/components/form-fields";
import { PRIORITY_LABELS, WORK_ORDER_TYPE_LABELS } from "@/lib/labels";
import { PERMISSIONS } from "@/lib/permissions";
import { updateWorkOrderAction } from "@/server/actions/execution";
import { requireActor, requirePermission } from "@/server/auth/actor";
import { getOrganizationUsers } from "@/server/services/catalog";
import { getWorkOrderDetail } from "@/server/services/portfolio";

export const metadata: Metadata = { title: "Modifier l'intervention" };

export const dynamic = "force-dynamic";

export default async function EditWorkOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.WORK_ORDER_MANAGE);
  const { id } = await params;
  const detail = await getWorkOrderDetail(actor, id);
  if (!detail) notFound();
  const query = await searchParams;
  const error = Array.isArray(query.error) ? query.error[0] : query.error;
  const users = await getOrganizationUsers(actor);

  return (
    <>
      <PageHeader
        eyebrow={detail.workOrder.reference}
        title="Modifier l'intervention"
        description={`${detail.workOrder.customerName} · ${detail.workOrder.siteName}`}
      />
      <Card className="max-w-4xl">
        <CardHeader>
          <CardTitle description="Le site et la référence ne sont pas modifiables.">Ordre de travail</CardTitle>
        </CardHeader>
        <CardContent>
          <FormError message={error} />
          <form action={updateWorkOrderAction}>
            <input type="hidden" name="workOrderId" value={detail.workOrder.id} />
            <input type="hidden" name="siteId" value={detail.workOrder.siteId} />
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                label="Type *"
                name="type"
                required
                defaultValue={detail.workOrder.type}
                options={Object.entries(WORK_ORDER_TYPE_LABELS).map(([value, label]) => ({ value, label }))}
              />
              <SelectField
                label="Priorité *"
                name="priority"
                required
                defaultValue={detail.workOrder.priority}
                options={Object.entries(PRIORITY_LABELS).map(([value, label]) => ({ value, label }))}
              />
              <TextField label="Titre *" name="title" required defaultValue={detail.workOrder.title} className="sm:col-span-2" />
              <TextField label="Date prévue" name="scheduledDate" type="date" defaultValue={detail.workOrder.scheduledDate} />
              <SelectField
                label="Responsable"
                name="responsibleId"
                defaultValue={detail.workOrder.responsibleId ?? ""}
                options={[
                  { value: "", label: "Non affecté" },
                  ...users.map((user) => ({ value: user.id, label: user.name })),
                ]}
              />
            </div>
            <div className="mt-3">
              <TextAreaField label="Description" name="description" defaultValue={detail.workOrder.description} rows={4} />
            </div>
            <FormActions cancelHref={`/work-orders/${detail.workOrder.id}`} submitLabel="Enregistrer" />
          </form>
        </CardContent>
      </Card>
    </>
  );
}
