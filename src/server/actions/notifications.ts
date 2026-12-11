"use server";

import { revalidatePath } from "next/cache";
import { requireActor } from "@/server/auth/actor";
import {
  markAllNotificationsRead,
  markNotificationRead,
} from "@/server/services/notifications";

export async function markNotificationReadAction(formData: FormData): Promise<void> {
  const actor = await requireActor();
  const notificationId = String(formData.get("notificationId") ?? "");
  if (!notificationId) return;
  await markNotificationRead(actor, notificationId);
  revalidatePath("/notifications");
  revalidatePath("/", "layout");
}

export async function markAllNotificationsReadAction(): Promise<void> {
  const actor = await requireActor();
  await markAllNotificationsRead(actor);
  revalidatePath("/notifications");
  revalidatePath("/", "layout");
}
