import {
  PERMISSIONS,
  hasAnyPermission,
  type PermissionCode,
} from "./permissions";

export type NavigationIcon =
  | "dashboard"
  | "work-orders"
  | "equipment"
  | "clients"
  | "anomalies"
  | "authorizations"
  | "procedures"
  | "reports"
  | "stats"
  | "admin";

export type NavigationItem = {
  href: string;
  label: string;
  shortLabel: string;
  icon: NavigationIcon;
  required: readonly PermissionCode[];
};

export type NavigationSection = {
  label: string;
  items: NavigationItem[];
};

const SECTIONS: NavigationSection[] = [
  {
    label: "Pilotage",
    items: [
      {
        href: "/dashboard",
        label: "Tableau de bord",
        shortLabel: "Pilotage",
        icon: "dashboard",
        required: [PERMISSIONS.DASHBOARD_READ],
      },
      {
        href: "/stats",
        label: "Statistiques",
        shortLabel: "Stats",
        icon: "stats",
        required: [PERMISSIONS.STATS_READ],
      },
    ],
  },
  {
    label: "Terrain",
    items: [
      {
        href: "/work-orders",
        label: "Interventions",
        shortLabel: "Interventions",
        icon: "work-orders",
        required: [
          PERMISSIONS.WORK_ORDER_READ_ALL,
          PERMISSIONS.WORK_ORDER_READ_BU,
          PERMISSIONS.WORK_ORDER_READ_SITE,
          PERMISSIONS.WORK_ORDER_READ_ASSIGNED,
          PERMISSIONS.WORK_ORDER_EXECUTE,
          PERMISSIONS.WORK_ORDER_MANAGE,
        ],
      },
      {
        href: "/equipment",
        label: "Patrimoine",
        shortLabel: "Patrimoine",
        icon: "equipment",
        required: [PERMISSIONS.EQUIPMENT_READ],
      },
      {
        href: "/clients",
        label: "Clients & sites",
        shortLabel: "Clients",
        icon: "clients",
        required: [PERMISSIONS.CUSTOMER_READ, PERMISSIONS.SITE_READ],
      },
      {
        href: "/anomalies",
        label: "Anomalies",
        shortLabel: "Anomalies",
        icon: "anomalies",
        required: [PERMISSIONS.ANOMALY_READ],
      },
      {
        href: "/authorizations",
        label: "Autorisations",
        shortLabel: "Autorisations",
        icon: "authorizations",
        required: [PERMISSIONS.AUTHORIZATION_READ],
      },
    ],
  },
  {
    label: "Référentiel",
    items: [
      {
        href: "/procedures",
        label: "Procédures",
        shortLabel: "Procédures",
        icon: "procedures",
        required: [PERMISSIONS.PROCEDURE_READ],
      },
    ],
  },
  {
    label: "Restitution",
    items: [
      {
        href: "/reports",
        label: "Rapports",
        shortLabel: "Rapports",
        icon: "reports",
        required: [PERMISSIONS.REPORT_READ],
      },
    ],
  },
  {
    label: "Organisation",
    items: [
      {
        href: "/admin",
        label: "Administration",
        shortLabel: "Admin",
        icon: "admin",
        required: [PERMISSIONS.ADMIN_MANAGE],
      },
    ],
  },
];

export function getNavigationFor(permissions: ReadonlySet<string>): NavigationSection[] {
  return SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => hasAnyPermission(permissions, item.required)),
  })).filter((section) => section.items.length > 0);
}

export function getMobileNavigation(permissions: ReadonlySet<string>): NavigationItem[] {
  const flat = getNavigationFor(permissions).flatMap((section) => section.items);
  const priority = ["/dashboard", "/work-orders", "/equipment", "/anomalies", "/clients", "/procedures", "/admin"];
  return priority
    .map((href) => flat.find((item) => item.href === href))
    .filter((item): item is NavigationItem => Boolean(item))
    .slice(0, 5);
}
