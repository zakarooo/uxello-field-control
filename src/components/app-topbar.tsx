import Link from "next/link";
import { Bell, LogOut } from "lucide-react";
import { Brand } from "@/components/brand";
import { Avatar } from "@/components/ui";
import { formatDate } from "@/lib/labels";
import { logoutAction } from "@/server/actions/auth";

export function AppTopbar({
  user,
  envLabel,
  unreadNotifications,
}: {
  user: { name: string; email: string; roles: string };
  envLabel: string;
  unreadNotifications: number;
}) {
  return (
    <header className="sticky top-8 z-30 border-b border-line bg-surface/90 backdrop-blur">
      <div className="page-container flex h-16 items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="lg:hidden">
            <Brand compact />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-navy-950">Espace de pilotage</p>
            <p className="hidden text-xs text-muted sm:block">
              {formatDate(new Date())} · {envLabel}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-4">
          <span className="hidden rounded-full border border-warning-200 bg-warning-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-warning-700 sm:inline-flex">
            {envLabel}
          </span>

          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar name={user.name} />
            <div className="hidden min-w-0 sm:block">
              <p className="truncate text-sm font-semibold text-navy-950">{user.name}</p>
              <p className="max-w-48 truncate text-[11px] text-muted" title={user.roles}>
                {user.roles}
              </p>
            </div>
          </div>

          <Link
            href="/notifications"
            className="relative inline-flex size-10 items-center justify-center rounded-lg border border-line bg-surface text-muted transition hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
            aria-label={`Notifications${unreadNotifications > 0 ? ` (${unreadNotifications} non lues)` : ""}`}
            title="Notifications"
          >
            <Bell className="size-4" aria-hidden="true" />
            {unreadNotifications > 0 ? (
              <span className="absolute -right-1 -top-1 inline-flex min-w-4 items-center justify-center rounded-full bg-danger-600 px-1 text-[9px] font-bold text-white">
                {unreadNotifications > 9 ? "9+" : unreadNotifications}
              </span>
            ) : null}
          </Link>

          <form action={logoutAction}>
            <button
              type="submit"
              className="inline-flex size-10 items-center justify-center rounded-lg border border-line bg-surface text-muted transition hover:border-danger-200 hover:bg-danger-50 hover:text-danger-600"
              aria-label="Se déconnecter"
              title="Se déconnecter"
            >
              <LogOut className="size-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
