import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui";
import { FormActions, FormError, SelectField, TextAreaField, TextField } from "@/components/form-fields";
import { PRIORITY_LABELS, SEVERITY_LABELS } from "@/lib/labels";
import { PERMISSIONS } from "@/lib/permissions";
import { createAnomalyAction } from "@/server/actions/quality";
import { requireActor } from "@/server/auth/actor";
import { getOrganizationUsers } from "@/server/services/catalog";
import {
  getWorkOrderEquipmentOptions,
  getWorkOrderOptions,
} from "@/server/services/quality";

export const metadata: Metadata = { title: "Nouvelle anomalie" };

export const dynamic = "force-dynamic";

export default async function NewAnomalyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const actor = await requireActor();
  if (
    !actor.permissions.has(PERMISSIONS.ANOMALY_CREATE) &&
    !actor.permissions.has(PERMISSIONS.ANOMALY_MANAGE)
  ) {
    return (
      <Card>
        <CardContent>
          <p className="text-sm text-muted">Votre rôle ne permet pas de déclarer une anomalie.</p>
          <Link href="/anomalies" className="mt-3 inline-block text-sm font-bold text-brand-700 hover:underline">
            Retour au registre
          </Link>
        </CardContent>
      </Card>
    );
  }

  const params = await searchParams;
  const first = (key: string) => (Array.isArray(params[key]) ? params[key]?.[0] : params[key]);
  const workOrderId = first("workOrder");
  const equipmentId = first("equipment");
  const responseId = first("response");
  const suggestedTitle = first("title");
  const suggestedDescription = first("description");
  const severityParam = first("severity");
  const priorityParam = first("priority");
  const suggestedSeverity =
    severityParam && severityParam in SEVERITY_LABELS ? severityParam : "medium";
  const suggestedPriority =
    priorityParam && priorityParam in PRIORITY_LABELS ? priorityParam : "medium";
  const error = first("error");

  const [workOrders, users] = await Promise.all([
    getWorkOrderOptions(actor),
    getOrganizationUsers(actor),
  ]);
  const selectedWorkOrder = workOrders.find((order) => order.id === workOrderId);
  const equipmentOptions = selectedWorkOrder
    ? await getWorkOrderEquipmentOptions(actor, selectedWorkOrder.id)
    : [];

  return (
    <>
      <PageHeader
        eyebrow="Qualité et sécurité"
        title="Nouvelle anomalie"
        description="Déclarez une anomalie depuis une intervention ou un équipement."
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(300px,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle description="Sélectionnez l'intervention concernée.">Contexte</CardTitle>
          </CardHeader>
          <CardContent>
            <FormError message={error} />
            <form method="get" className="flex flex-wrap items-end gap-2">
              <div className="min-w-56 flex-1">
                <label htmlFor="workOrder" className="mb-1.5 block text-xs font-semibold text-navy-900">
                  Intervention
                </label>
                <select id="workOrder" name="workOrder" defaultValue={workOrderId ?? ""} className="h-10 w-full rounded-lg border border-line bg-white px-3 text-sm">
                  <option value="">Sélectionner</option>
                  {workOrders.map((order) => (
                    <option key={order.id} value={order.id}>
                      {order.reference} · {order.title}
                    </option>
                  ))}
                </select>
              </div>
              <button type="submit" className="h-10 rounded-lg bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-800">
                Charger
              </button>
            </form>

            {selectedWorkOrder ? (
              <form action={createAnomalyAction} className="mt-5 border-t border-line pt-5">
                <input type="hidden" name="workOrderId" value={selectedWorkOrder.id} />
                <input type="hidden" name="returnTo" value={workOrderId ? `/work-orders/${workOrderId}` : "/anomalies"} />
                {responseId ? <input type="hidden" name="checklistResponseId" value={responseId} /> : null}
                <div className="grid gap-3 sm:grid-cols-2">
                  <SelectField
                    label="Équipement *"
                    name="equipmentId"
                    required
                    defaultValue={equipmentId ?? ""}
                    options={[
                      { value: "", label: "Sélectionner un équipement" },
                      ...equipmentOptions.map((item) => ({
                        value: item.id,
                        label: `${item.internalRef} · ${item.categoryName}`,
                      })),
                    ]}
                    className="sm:col-span-2"
                  />
                  <TextField label="Titre *" name="title" required defaultValue={suggestedTitle ?? ""} className="sm:col-span-2" />
                  <SelectField
                    label="Gravité *"
                    name="severity"
                    required
                    defaultValue={suggestedSeverity}
                    options={Object.entries(SEVERITY_LABELS).map(([value, label]) => ({ value, label }))}
                  />
                  <SelectField
                    label="Priorité *"
                    name="priority"
                    required
                    defaultValue={suggestedPriority}
                    options={Object.entries(PRIORITY_LABELS).map(([value, label]) => ({ value, label }))}
                  />
                  <SelectField
                    label="Responsable"
                    name="responsibleId"
                    defaultValue=""
                    options={[
                      { value: "", label: "Non affecté" },
                      ...users.map((user) => ({ value: user.id, label: user.name })),
                    ]}
                  />
                  <TextField label="Échéance" name="dueDate" type="date" />
                </div>
                <div className="mt-3">
                  <TextAreaField
                    label="Description"
                    name="description"
                    rows={4}
                    defaultValue={suggestedDescription ?? ""}
                    placeholder="Constat, localisation, conséquence…"
                  />
                </div>
                <FormActions cancelHref={workOrderId ? `/work-orders/${workOrderId}` : "/anomalies"} submitLabel="Déclarer l'anomalie" />
              </form>
            ) : (
              <p className="mt-4 text-sm text-muted">
                Sélectionnez une intervention pour charger ses équipements.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle description="Règles de gestion.">Qualité</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs leading-5 text-muted">
            <p>Une anomalie critique ne peut pas être clôturée sans résolution, preuve et validation.</p>
            <p>La clôture d&apos;une intervention ne clôture jamais automatiquement ses anomalies.</p>
            <p>Les données et critères sont fictifs dans ce prototype.</p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
