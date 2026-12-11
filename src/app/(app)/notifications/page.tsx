import type { Metadata } from "next";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  PageHeader,
} from "@/components/ui";
import { formatDateTime } from "@/lib/labels";
import { requireActor } from "@/server/auth/actor";
import { getNotifications } from "@/server/services/notifications";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/server/actions/notifications";

export const metadata: Metadata = { title: "Notifications" };

export const dynamic = "force-dynamic";

const TYPE_LABELS: Record<string, string> = {
  procedure_review_technical: "Revue technique",
  procedure_review_qse: "Revue QSE",
  procedure_review_rejected: "Corrections demandées",
  procedure_publish_ready: "Prêt à publier",
  procedure_published: "Publication",
  procedure_suspended: "Suspension",
  procedure_resumed: "Remise en service",
  procedure_archived: "Archivage",
};

export default async function NotificationsPage() {
  const actor = await requireActor();
  const notifications = await getNotifications(actor);
  const unread = notifications.filter((notification) => !notification.readAt).length;

  return (
    <>
      <PageHeader
        eyebrow="Suivi"
        title="Notifications"
        description="Revues, corrections, publications et suspensions des modes opératoires."
        actions={
          <>
            <Badge tone={unread > 0 ? "warning" : "neutral"}>{unread} non lue(s)</Badge>
            {unread > 0 ? (
              <form action={markAllNotificationsReadAction}>
                <Button type="submit" variant="secondary">
                  <CheckCheck className="size-4" aria-hidden="true" />
                  Tout marquer comme lu
                </Button>
              </form>
            ) : null}
          </>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle description="Les notifications sont propres à votre compte.">
            Boîte de réception
          </CardTitle>
          <Bell className="size-5 text-brand-600" aria-hidden="true" />
        </CardHeader>
        <CardContent className="pt-3">
          {notifications.length === 0 ? (
            <EmptyState
              title="Aucune notification"
              description="Les demandes de revue et décisions apparaîtront ici."
              icon={<Bell className="size-5" />}
            />
          ) : (
            <ul className="divide-y divide-line">
              {notifications.map((notification) => (
                <li key={notification.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={notification.readAt ? "neutral" : "info"}>
                          {TYPE_LABELS[notification.type] ?? notification.type}
                        </Badge>
                        {!notification.readAt ? <Badge tone="warning">Non lue</Badge> : null}
                      </div>
                      <p className="mt-1 text-sm font-semibold text-navy-950">
                        {notification.title}
                      </p>
                      {notification.body ? (
                        <p className="mt-1 text-xs leading-5 text-muted">{notification.body}</p>
                      ) : null}
                      <p className="mt-1 text-[10px] text-muted">
                        {formatDateTime(notification.createdAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {notification.entityType === "procedure_version" ? (
                        <Link
                          href="/procedures"
                          className="text-xs font-bold text-brand-700 hover:underline"
                        >
                          Ouvrir le référentiel
                        </Link>
                      ) : null}
                      {!notification.readAt ? (
                        <form action={markNotificationReadAction}>
                          <input
                            type="hidden"
                            name="notificationId"
                            value={notification.id}
                          />
                          <Button type="submit" size="sm" variant="secondary">
                            Marquer lu
                          </Button>
                        </form>
                      ) : null}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
