"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { PERMISSIONS } from "@/lib/permissions";
import { requireActor, requirePermission } from "@/server/auth/actor";
import { generateWorkOrderReport } from "@/server/services/reports";

export async function generateReportAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  requirePermission(actor, PERMISSIONS.REPORT_GENERATE);
  const workOrderId = String(formData.get("workOrderId") ?? "");
  const path = `/work-orders/${workOrderId}`;
  const result = await generateWorkOrderReport(actor, workOrderId);
  if (!result.ok) {
    const separator = path.includes("?") ? "&" : "?";
    redirect(`${path}${separator}error=${encodeURIComponent(result.error)}`);
  }

  revalidatePath(path);
  revalidatePath("/reports");
  redirect(`${path}?report=${encodeURIComponent(result.reportNumber)}`);
}
