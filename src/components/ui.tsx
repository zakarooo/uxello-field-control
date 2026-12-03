import Link from "next/link";
import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  InputHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";
import {
  ANOMALY_STATUS_LABELS,
  AUTHORIZATION_STATUS_LABELS,
  CORRECTIVE_ACTION_STATUS_LABELS,
  EQUIPMENT_STATUS_LABELS,
  PRIORITY_LABELS,
  PROCEDURE_STATUS_LABELS,
  SEVERITY_LABELS,
  WORK_ORDER_STATUS_LABELS,
  labelFor,
} from "@/lib/labels";

/* -------------------------------------------------------------------------- */
/* Boutons                                                                    */
/* -------------------------------------------------------------------------- */

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-navy-900 text-white shadow-sm hover:bg-navy-800 active:bg-navy-950 disabled:hover:bg-navy-900",
  secondary:
    "border border-line bg-surface text-ink shadow-sm hover:border-navy-200 hover:bg-navy-50",
  ghost: "text-muted hover:bg-navy-50 hover:text-ink",
  danger: "bg-danger-500 text-white shadow-sm hover:bg-danger-600",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-sm",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-5 text-base",
};

const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50";

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button
      type={type}
      className={cn(buttonBase, buttonVariants[variant], buttonSizes[size], className)}
      {...props}
    />
  );
}

export function LinkButton({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <Link
      href={href}
      className={cn(buttonBase, buttonVariants[variant], buttonSizes[size], className)}
      {...props}
    >
      {children}
    </Link>
  );
}

/* -------------------------------------------------------------------------- */
/* Cartes et structure                                                        */
/* -------------------------------------------------------------------------- */

export function Card({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("rounded-xl border border-line bg-surface shadow-card", className)}>
      {children}
    </section>
  );
}

export function CardHeader({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn("flex flex-wrap items-start justify-between gap-3 px-5 pt-5", className)}>{children}</div>;
}

export function CardTitle({
  className,
  children,
  description,
}: {
  className?: string;
  children: ReactNode;
  description?: string;
}) {
  return (
    <div>
      <h2 className={cn("text-sm font-bold uppercase tracking-[0.08em] text-navy-900", className)}>
        {children}
      </h2>
      {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
    </div>
  );
}

export function CardContent({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn("px-5 py-5", className)}>{children}</div>;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-brand-600">{eyebrow}</p>
        ) : null}
        <h1 className="text-balance text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function SectionTitle({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-base font-bold text-navy-950">{title}</h2>
        {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Badges et statuts                                                          */
/* -------------------------------------------------------------------------- */

export type BadgeTone = "neutral" | "info" | "success" | "warning" | "danger" | "purple" | "dark";

const badgeTones: Record<BadgeTone, string> = {
  neutral: "bg-navy-50 text-navy-700 ring-navy-100",
  info: "bg-brand-50 text-brand-700 ring-brand-100",
  success: "bg-success-50 text-success-700 ring-success-100",
  warning: "bg-warning-50 text-warning-700 ring-warning-100",
  danger: "bg-danger-50 text-danger-700 ring-danger-100",
  purple: "bg-purple-50 text-purple-700 ring-purple-100",
  dark: "bg-navy-900 text-white ring-navy-800",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset",
        badgeTones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

type StatusKind =
  | "work-order"
  | "priority"
  | "severity"
  | "equipment"
  | "procedure"
  | "anomaly"
  | "corrective-action"
  | "validation"
  | "authorization"
  | "stop-point";

const statusTones: Record<StatusKind, Record<string, BadgeTone>> = {
  "work-order": {
    draft: "neutral",
    planned: "info",
    assigned: "info",
    in_progress: "warning",
    pending_validation: "purple",
    validated: "success",
    closed: "neutral",
    cancelled: "neutral",
  },
  priority: { low: "neutral", medium: "info", high: "warning", critical: "danger" },
  severity: { low: "info", medium: "warning", high: "warning", critical: "danger" },
  equipment: {
    in_service: "success",
    degraded: "warning",
    out_of_service: "danger",
    decommissioned: "neutral",
  },
  procedure: {
    draft: "neutral",
    in_review: "warning",
    validated: "info",
    published: "success",
    archived: "neutral",
  },
  anomaly: {
    open: "danger",
    acknowledged: "warning",
    action_planned: "info",
    in_progress: "warning",
    resolved: "success",
    validated: "success",
    closed: "neutral",
  },
  "corrective-action": {
    planned: "info",
    in_progress: "warning",
    done: "success",
    verified: "success",
    cancelled: "neutral",
  },
  validation: { pending: "warning", approved: "success", rejected: "danger" },
  authorization: {
    requested: "warning",
    approved: "info",
    rejected: "danger",
    active: "success",
    ended: "neutral",
    restored: "success",
  },
  "stop-point": { pending: "warning", released: "success", blocked: "danger" },
};

const statusLabels: Record<StatusKind, Record<string, string>> = {
  "work-order": WORK_ORDER_STATUS_LABELS,
  priority: PRIORITY_LABELS,
  severity: SEVERITY_LABELS,
  equipment: EQUIPMENT_STATUS_LABELS,
  procedure: PROCEDURE_STATUS_LABELS,
  anomaly: ANOMALY_STATUS_LABELS,
  "corrective-action": CORRECTIVE_ACTION_STATUS_LABELS,
  validation: { pending: "En attente", approved: "Approuvée", rejected: "Refusée" },
  authorization: AUTHORIZATION_STATUS_LABELS,
  "stop-point": { pending: "En attente", released: "Levée", blocked: "Bloquée" },
};

export function StatusBadge({ kind, value }: { kind: StatusKind; value: string | null | undefined }) {
  if (!value) return <span className="text-muted">—</span>;
  return (
    <Badge tone={statusTones[kind][value] ?? "neutral"}>
      {labelFor(statusLabels[kind], value)}
    </Badge>
  );
}

/* -------------------------------------------------------------------------- */
/* KPI et progression                                                         */
/* -------------------------------------------------------------------------- */

export function ProgressBar({
  value,
  tone = "brand",
  className,
}: {
  value: number;
  tone?: "brand" | "success" | "danger" | "warning";
  className?: string;
}) {
  const percentage = Math.max(0, Math.min(100, value * 100));
  const colors = {
    brand: "bg-brand-500",
    success: "bg-success-600",
    danger: "bg-danger-500",
    warning: "bg-warning-600",
  };
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-navy-100", className)}>
      <div
        className={cn("h-full rounded-full transition-[width]", colors[tone])}
        style={{ width: `${percentage}%` }}
      />
    </div>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  icon,
  tone = "info",
  href,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  tone?: "neutral" | "info" | "success" | "warning" | "danger" | "purple";
  href?: string;
}) {
  const toneStyles = {
    neutral: "bg-navy-50 text-navy-700",
    info: "bg-brand-50 text-brand-700",
    success: "bg-success-50 text-success-700",
    warning: "bg-warning-50 text-warning-700",
    danger: "bg-danger-50 text-danger-700",
    purple: "bg-purple-50 text-purple-700",
  };

  const content = (
    <div className="flex h-full flex-col justify-between gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-[0.1em] text-muted">{label}</p>
        {icon ? (
          <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", toneStyles[tone])}>
            {icon}
          </span>
        ) : null}
      </div>
      <div>
        <p className="text-3xl font-bold tracking-tight text-navy-950">{value}</p>
        {hint ? <p className="mt-1 text-xs leading-5 text-muted">{hint}</p> : null}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="group rounded-xl border border-line bg-surface shadow-card transition hover:-translate-y-0.5 hover:border-navy-200 hover:shadow-lifted"
      >
        {content}
      </Link>
    );
  }

  return <div className="rounded-xl border border-line bg-surface shadow-card">{content}</div>;
}

/* -------------------------------------------------------------------------- */
/* Formulaires                                                                */
/* -------------------------------------------------------------------------- */

export const inputClassName =
  "h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink shadow-sm outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:ring-2 focus:ring-brand-100 disabled:bg-navy-50";

export const selectClassName =
  "h-10 w-full cursor-pointer rounded-lg border border-line bg-surface px-3 text-sm text-ink shadow-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100";

export const textareaClassName =
  "min-h-24 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink shadow-sm outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:ring-2 focus:ring-brand-100";

export function Field({
  label,
  htmlFor,
  hint,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="block text-xs font-semibold text-navy-900">
        {label}
      </label>
      {children}
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(inputClassName, className)} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(selectClassName, className)} {...props}>
      {children}
    </select>
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(textareaClassName, className)} {...props} />;
}

/* -------------------------------------------------------------------------- */
/* Divers                                                                     */
/* -------------------------------------------------------------------------- */

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {icon ? (
        <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-navy-50 text-navy-500">
          {icon}
        </div>
      ) : null}
      <h3 className="text-base font-bold text-navy-950">{title}</h3>
      {description ? <p className="mt-2 max-w-md text-sm leading-6 text-muted">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const parts = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
  return (
    <span
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-800 ring-1 ring-brand-200",
        className,
      )}
      aria-hidden="true"
    >
      {parts}
    </span>
  );
}

export function InlineNotice({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "warning" | "danger" | "success";
  title: string;
  children?: ReactNode;
}) {
  const styles = {
    info: "border-brand-200 bg-brand-50 text-brand-900",
    warning: "border-warning-200 bg-warning-50 text-warning-900",
    danger: "border-danger-200 bg-danger-50 text-danger-900",
    success: "border-success-200 bg-success-50 text-success-900",
  };
  return (
    <div className={cn("rounded-xl border px-4 py-3 text-sm", styles[tone])}>
      <p className="font-bold">{title}</p>
      {children ? <div className="mt-1 leading-6">{children}</div> : null}
    </div>
  );
}

export function DefinitionItem({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-1 text-sm font-medium text-ink">{children}</dd>
    </div>
  );
}
