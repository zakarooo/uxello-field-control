"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { respondChecklistItemAction } from "@/server/actions/execution";
import { cn } from "@/lib/utils";

const options = [
  { value: "conforme", label: "Conforme", style: "peer-checked:border-success-600 peer-checked:bg-success-50 peer-checked:text-success-700" },
  { value: "non_conforme", label: "Non conforme", style: "peer-checked:border-danger-500 peer-checked:bg-danger-50 peer-checked:text-danger-700" },
  { value: "non_applicable", label: "Non applicable", style: "peer-checked:border-navy-400 peer-checked:bg-navy-50 peer-checked:text-navy-800" },
  { value: "non_teste", label: "Non testé", style: "peer-checked:border-warning-600 peer-checked:bg-warning-50 peer-checked:text-warning-700" },
] as const;

export function ChecklistResponseForm({
  itemId,
  label,
  equipmentRef,
  templates,
  defaultResult,
  defaultJustification,
  defaultComment,
}: {
  itemId: string;
  label: string;
  equipmentRef: string;
  templates: Record<string, string> | null;
  defaultResult: string | null;
  defaultJustification: string | null;
  defaultComment: string | null;
}) {
  const safeTemplates = templates ?? {};
  const initialResult = defaultResult ?? "";
  const initialAuto = initialResult ? safeTemplates[initialResult] ?? "" : "";
  const [result, setResult] = useState(initialResult);
  const [comment, setComment] = useState(defaultComment || initialAuto);
  const [lastAuto, setLastAuto] = useState(initialAuto);

  function selectResult(value: string) {
    setResult(value);
    const auto = safeTemplates[value] ?? "";
    if (!comment || comment === lastAuto) {
      setComment(auto);
      setLastAuto(auto);
    }
  }

  return (
    <form action={respondChecklistItemAction} className="mt-3 space-y-2">
      <input type="hidden" name="itemId" value={itemId} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {options.map((option) => (
          <label key={option.value} className="cursor-pointer">
            <input
              type="radio"
              name="result"
              value={option.value}
              checked={result === option.value}
              onChange={() => selectResult(option.value)}
              className="peer sr-only"
              required
            />
            <span
              className={cn(
                "flex min-h-11 items-center justify-center rounded-lg border border-line bg-white px-2 text-center text-xs font-semibold text-muted transition",
                option.style,
              )}
            >
              {option.label}
            </span>
          </label>
        ))}
      </div>
      <textarea
        name="justification"
        defaultValue={defaultJustification ?? ""}
        rows={2}
        placeholder="Justification obligatoire pour Non applicable ou Non testé"
        className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm"
      />
      <textarea
        name="comment"
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        rows={2}
        placeholder={`Commentaire proposé pour ${label} (${equipmentRef})`}
        className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm"
      />
      <p className="text-[10px] leading-4 text-muted">
        Le commentaire proposé peut être modifié avant enregistrement. Aucune mesure ni observation
        n&apos;est inventée.
      </p>
      <Button type="submit" size="sm">
        Enregistrer le contrôle
      </Button>
    </form>
  );
}
