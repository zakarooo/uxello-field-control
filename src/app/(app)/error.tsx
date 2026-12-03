"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";

export default function ApplicationError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-xl rounded-xl border border-danger-200 bg-surface p-8 text-center shadow-card">
      <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-danger-50 text-danger-600">
        <AlertTriangle className="size-7" aria-hidden="true" />
      </span>
      <h1 className="mt-5 text-xl font-bold text-navy-950">Une erreur est survenue</h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        L&apos;opération n&apos;a pas pu être terminée. Vérifiez les données saisies, puis réessayez.
      </p>
      {error.digest ? (
        <p className="mt-3 font-mono text-[10px] text-muted">Référence technique : {error.digest}</p>
      ) : null}
      <button
        type="button"
        onClick={reset}
        className="mt-6 inline-flex h-10 items-center gap-2 rounded-lg bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-800"
      >
        <RotateCcw className="size-4" aria-hidden="true" />
        Réessayer
      </button>
    </div>
  );
}
