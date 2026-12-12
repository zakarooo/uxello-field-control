import { and, eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { equipment } from "@/db/schema";
import { requireActor, requirePermission } from "@/server/auth/actor";
import { PERMISSIONS } from "@/lib/permissions";
import { getVisibleSiteIds } from "@/server/auth/scope";

export const dynamic = "force-dynamic";

export default async function EquipmentQrPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.EQUIPMENT_READ);
  const { token } = await params;
  const rows = await db
    .select({ id: equipment.id, siteId: equipment.siteId })
    .from(equipment)
    .where(
      and(
        eq(equipment.qrToken, token),
        eq(equipment.organizationId, actor.organizationId),
      ),
    )
    .limit(1);

  const result = rows[0];
  if (!result) notFound();

  const scope = await getVisibleSiteIds(actor);
  if (!scope.all && !scope.ids.includes(result.siteId)) notFound();

  redirect(`/equipment/${result.id}`);
}
