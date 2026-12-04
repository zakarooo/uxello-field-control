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
import type { NavigationIcon, NavigationItem } from "@/lib/navigation";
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

export function MobileNavigation({ items }: { items: NavigationItem[] }) {
  const pathname = usePathname();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-16px_rgba(16,42,67,0.35)] backdrop-blur lg:hidden"
      aria-label="Navigation mobile"
    >
      <ul className="flex items-stretch justify-around px-1">
        {items.map((item) => {
          const Icon = icons[item.icon];
          const active =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 text-[10px] font-semibold transition-colors",
                  active ? "text-brand-700" : "text-muted hover:text-navy-900",
                )}
              >
                <Icon className="size-5" strokeWidth={active ? 2.3 : 1.8} aria-hidden="true" />
                <span className="max-w-full truncate">{item.shortLabel}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
