import { Check, Circle, XCircle } from "lucide-react";
import { WORK_ORDER_STATUS_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";

const steps = [
  { key: "draft", label: "Brouillon" },
  { key: "planned", label: "Planifiée" },
  { key: "assigned", label: "Affectée" },
  { key: "in_progress", label: "En cours" },
  { key: "pending_validation", label: "À valider" },
  { key: "validated", label: "Validée" },
  { key: "closed", label: "Clôturée" },
] as const;

export function WorkOrderStepper({ status }: { status: string }) {
  if (status === "cancelled") {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-danger-200 bg-danger-50 px-3 py-2 text-xs font-semibold text-danger-700">
        <XCircle className="size-4" aria-hidden="true" />
        Intervention annulée — {WORK_ORDER_STATUS_LABELS.cancelled}
      </div>
    );
  }

  const currentIndex = steps.findIndex((step) => step.key === status);
  const activeIndex = currentIndex >= 0 ? currentIndex : 0;

  return (
    <ol className="scrollbar-thin flex min-w-max items-start gap-1 overflow-x-auto pb-1">
      {steps.map((step, index) => {
        const done = index < activeIndex;
        const active = index === activeIndex;
        return (
          <li key={step.key} className="flex min-w-24 flex-1 items-start gap-1">
            <div className="flex flex-1 flex-col items-center gap-1.5">
              <span
                className={cn(
                  "flex size-7 items-center justify-center rounded-full border text-[10px] font-bold",
                  done && "border-success-600 bg-success-600 text-white",
                  active && "border-navy-900 bg-navy-900 text-white",
                  !done && !active && "border-line bg-surface text-muted",
                )}
              >
                {done ? (
                  <Check className="size-3.5" aria-hidden="true" />
                ) : active ? (
                  <Circle className="size-2 fill-current" aria-hidden="true" />
                ) : (
                  index + 1
                )}
              </span>
              <span
                className={cn(
                  "text-center text-[10px] font-semibold leading-4",
                  active ? "text-navy-950" : done ? "text-success-700" : "text-muted",
                )}
              >
                {step.label}
              </span>
            </div>
            {index < steps.length - 1 ? (
              <span
                className={cn(
                  "mt-3.5 h-px w-3 shrink-0 sm:w-5",
                  index < activeIndex ? "bg-success-600" : "bg-line",
                )}
                aria-hidden="true"
              />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
