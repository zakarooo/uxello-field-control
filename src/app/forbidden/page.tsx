import type { Metadata } from "next";
import { LockKeyhole } from "lucide-react";
import { Brand } from "@/components/brand";
import { LinkButton } from "@/components/ui";
import { PrototypeBanner } from "@/components/prototype-banner";

export const metadata: Metadata = {
  title: "Accès refusé",
};

export default function ForbiddenPage() {
  return (
    <div className="min-h-screen bg-canvas">
      <PrototypeBanner />
      <main className="mx-auto flex min-h-[calc(100vh-2rem)] w-full max-w-lg flex-col items-center justify-center px-5 py-12 text-center">
        <Brand />
        <div className="mt-10 w-full rounded-2xl border border-line bg-surface p-8 shadow-card">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-danger-50 text-danger-600">
            <LockKeyhole className="size-7" aria-hidden="true" />
          </span>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-danger-600">Erreur 403</p>
          <h1 className="mt-2 text-2xl font-bold text-navy-950">Accès non autorisé</h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            Votre rôle ou votre périmètre ne permet pas d&apos;accéder à cette ressource. Si vous
            pensez qu&apos;il s&apos;agit d&apos;une erreur, contactez un administrateur.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <LinkButton href="/dashboard">Retour au tableau de bord</LinkButton>
            <LinkButton href="/login" variant="secondary">
              Changer de compte
            </LinkButton>
          </div>
        </div>
        <p className="mt-8 text-[10px] leading-5 text-muted">
          Prototype indépendant – non affilié à Uxello ou VINCI Energies.
        </p>
      </main>
    </div>
  );
}
