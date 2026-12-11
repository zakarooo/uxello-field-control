import { eq } from "drizzle-orm";
import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { db } from "@/db";
import { organizations } from "@/db/schema";
import { env } from "@/lib/env";
import { roleLabel } from "@/lib/labels";
import { getMobileNavigation, getNavigationFor } from "@/lib/navigation";
import { requireActor } from "@/server/auth/actor";
import { getUnreadNotificationCount } from "@/server/services/notifications";

const envLabels: Record<string, string> = {
  dev: "Développement",
  test: "Tests",
  demo: "Démonstration",
};

export default async function ApplicationLayout({ children }: { children: ReactNode }) {
  const actor = await requireActor();

  const organizationRows = await db
    .select({ name: organizations.name })
    .from(organizations)
    .where(eq(organizations.id, actor.organizationId))
    .limit(1);

  const organizationName =
    organizationRows[0]?.name ?? "Organisation de démonstration (fictive)";
  const sections = getNavigationFor(actor.permissions);
  const mobileItems = getMobileNavigation(actor.permissions);
  const roles = [...new Set(actor.roleCodes.map((code) => roleLabel(code)))].join(" · ");
  const envLabel = envLabels[env.APP_ENV] ?? "Développement";
  const unreadNotifications = await getUnreadNotificationCount(actor);

  return (
    <AppShell
      sections={sections}
      mobileItems={mobileItems}
      organizationName={organizationName}
      user={{
        name: actor.name,
        email: actor.email,
        jobTitle: actor.jobTitle,
        roles: roles || "Aucun rôle actif",
      }}
      envLabel={envLabel}
      unreadNotifications={unreadNotifications}
    >
      {children}
    </AppShell>
  );
}
