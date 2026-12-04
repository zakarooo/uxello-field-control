"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpenCheck,
  Boxes,
  Building2,
  ClipboardList,
  FileText,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { Brand } from "@/components/brand";
import type { NavigationIcon, NavigationSection } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const icons: Record<NavigationIcon, LucideIcon> = {
  dashboard: LayoutDashboard,
  "work-orders": ClipboardList,
  equipment: Boxes,
  clients: Building2,
  anomalies: TriangleAlert,
  authorizations: ShieldCheck,
  procedures: BookOpenCheck,
  reports: FileText,
  stats: BarChart3,
  admin: Settings,
};

export type SidebarUser = {
  name: string;
  email: string;
  jobTitle: string | null;
  roles: string;
};

export function Sidebar({
  sections,
  organizationName,
  user,
  envLabel,
}: {
  sections: NavigationSection[];
  organizationName: string;
  user: SidebarUser;
  envLabel: string;
}) {
  const pathname = usePathname();

  return (
    <aside className="sticky top-8 hidden h-[calc(100vh-2rem)] w-72 shrink-0 flex-col border-r border-white/10 bg-navy-950 text-navy-100 lg:flex">
      <div className="px-5 pb-5 pt-6">
        <Brand variant="light" />
      </div>

      <div className="mx-4 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-navy-400">Organisation</p>
        <p className="mt-1 truncate text-sm font-semibold text-white" title={organizationName}>
          {organizationName}
        </p>
        <p className="mt-0.5 text-[11px] text-navy-300">Environnement {envLabel}</p>
      </div>

      <nav className="scrollbar-thin mt-5 flex-1 overflow-y-auto px-3" aria-label="Navigation principale">
        {sections.map((section) => (
          <div key={section.label} className="mb-5">
            <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-navy-500">
              {section.label}
            </p>
            <ul className="space-y-1">
              {section.items.map((item) => {
                const Icon = icons[item.icon];
                const active =
                  pathname === item.href ||
                  (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                        active
                          ? "bg-white/10 text-white shadow-inner"
                          : "text-navy-200 hover:bg-white/[0.06] hover:text-white",
                      )}
                    >
                      <Icon
                        className={cn(
                          "size-[18px] shrink-0",
                          active ? "text-brand-300" : "text-navy-400 group-hover:text-brand-300",
                        )}
                        strokeWidth={1.9}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                      {active ? (
                        <span className="ml-auto h-4 w-0.5 rounded-full bg-brand-400" aria-hidden="true" />
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-3 rounded-lg px-1 py-1">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-500/20 text-xs font-bold text-brand-200 ring-1 ring-brand-400/30">
            {user.name
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part.charAt(0))
              .join("")}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{user.name}</p>
            <p className="truncate text-[11px] text-navy-300" title={user.roles}>
              {user.roles}
            </p>
          </div>
        </div>
        <p className="mt-3 text-[9px] leading-4 text-navy-500">
          Prototype indépendant – non affilié à Uxello ou VINCI Energies. Données fictives.
        </p>
      </div>
    </aside>
  );
}
