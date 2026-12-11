import type { ReactNode } from "react";
import { AppTopbar } from "@/components/app-topbar";
import { MobileNavigation } from "@/components/mobile-navigation";
import { PrototypeBanner } from "@/components/prototype-banner";
import { Sidebar, type SidebarUser } from "@/components/sidebar";
import type { NavigationItem, NavigationSection } from "@/lib/navigation";

export function AppShell({
  sections,
  mobileItems,
  organizationName,
  user,
  envLabel,
  unreadNotifications,
  children,
}: {
  sections: NavigationSection[];
  mobileItems: NavigationItem[];
  organizationName: string;
  user: SidebarUser;
  envLabel: string;
  unreadNotifications: number;
  children: ReactNode;
}) {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-navy-950 focus:shadow-lifted"
      >
        Aller au contenu principal
      </a>
      <PrototypeBanner />
      <div className="flex min-h-screen">
        <Sidebar
          sections={sections}
          organizationName={organizationName}
          user={user}
          envLabel={envLabel}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <AppTopbar
            user={user}
            envLabel={envLabel}
            unreadNotifications={unreadNotifications}
          />
          <main id="main" className="flex-1 pb-24 lg:pb-10">
            <div className="page-container py-6 lg:py-8">{children}</div>
          </main>
          <footer className="border-t border-line bg-surface px-4 py-4 pb-24 text-center text-[10px] leading-5 text-muted lg:pb-4">
            UXELLO FIELD CONTROL · Prototype indépendant, non affilié à Uxello ou VINCI Energies ·
            Données fictives, procédures et seuils à valider par des experts métier.
          </footer>
        </div>
      </div>
      <MobileNavigation items={mobileItems} />
    </>
  );
}
