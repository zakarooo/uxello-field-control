export const PERIOD_OPTIONS = [
  { value: "30", label: "30 derniers jours" },
  { value: "90", label: "90 derniers jours" },
  { value: "365", label: "12 derniers mois" },
  { value: "all", label: "Tout l'historique" },
] as const;

export type PeriodValue = (typeof PERIOD_OPTIONS)[number]["value"];

export const ACTIVITY_OPTIONS = [
  { value: "preventive", label: "Maintenance préventive" },
  { value: "corrective", label: "Maintenance corrective" },
  { value: "troubleshooting", label: "Dépannage" },
  { value: "works", label: "Travaux et modifications" },
  { value: "periodic_inspection", label: "Vérification périodique" },
  { value: "commissioning", label: "Mise en service" },
] as const;

export type ActivityValue = (typeof ACTIVITY_OPTIONS)[number]["value"];

export type DashboardFilters = {
  period: PeriodValue;
  customerId: string | null;
  siteId: string | null;
  activity: ActivityValue | null;
  responsibleId: string | null;
  fromDate: string | null;
  toDate: string | null;
};

type RawSearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function isUuid(value: string | undefined): value is string {
  return Boolean(value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value));
}

export function parseDashboardFilters(input: RawSearchParams): DashboardFilters {
  const periodRaw = first(input.period);
  const period = PERIOD_OPTIONS.some((option) => option.value === periodRaw)
    ? (periodRaw as PeriodValue)
    : "90";

  const activityRaw = first(input.activity);
  const activity = ACTIVITY_OPTIONS.some((option) => option.value === activityRaw)
    ? (activityRaw as ActivityValue)
    : null;

  const customerIdRaw = first(input.customer);
  const siteIdRaw = first(input.site);
  const responsibleIdRaw = first(input.responsible);

  let fromDate: string | null = null;
  let toDate: string | null = null;
  if (period !== "all") {
    const days = Number(period);
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - days);
    fromDate = start.toISOString().slice(0, 10);
    toDate = end.toISOString().slice(0, 10);
  }

  return {
    period,
    customerId: isUuid(customerIdRaw) ? customerIdRaw : null,
    siteId: isUuid(siteIdRaw) ? siteIdRaw : null,
    activity,
    responsibleId: responsibleIdRaw ? responsibleIdRaw.slice(0, 100) : null,
    fromDate,
    toDate,
  };
}

export type ListFilters = {
  q: string | null;
  status: string | null;
  type: string | null;
  category: string | null;
  siteId: string | null;
  severity: string | null;
};

export function parseListFilters(input: RawSearchParams): ListFilters {
  const q = first(input.q)?.trim().slice(0, 100);
  const status = first(input.status)?.slice(0, 50);
  const type = first(input.type)?.slice(0, 50);
  const category = first(input.category)?.slice(0, 50);
  const siteId = first(input.site);
  const severity = first(input.severity)?.slice(0, 20);

  return {
    q: q || null,
    status: status || null,
    type: type || null,
    category: category || null,
    siteId: isUuid(siteId) ? siteId : null,
    severity: severity || null,
  };
}
