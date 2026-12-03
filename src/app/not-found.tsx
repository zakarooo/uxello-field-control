import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { Brand } from "@/components/brand";
import { LinkButton } from "@/components/ui";
import { PrototypeBanner } from "@/components/prototype-banner";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-canvas">
      <PrototypeBanner />
      <main className="mx-auto flex min-h-[calc(100vh-2rem)] w-full max-w-lg flex-col items-center justify-center px-5 py-12 text-center">
        <Brand />
        <div className="mt-10 w-full rounded-2xl border border-line bg-surface p-8 shadow-card">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-navy-50 text-navy-500">
            <FileQuestion className="size-7" aria-hidden="true" />
          </span>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.16em] text-brand-600">Erreur 404</p>
          <h1 className="mt-2 text-2xl font-bold text-navy-950">Ressource introuvable</h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            La page ou l&apos;élément demandé n&apos;existe pas, ou n&apos;est pas accessible dans
            votre périmètre.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <LinkButton href="/dashboard">Retour au tableau de bord</LinkButton>
            <Link
              href="/work-orders"
              className="inline-flex h-10 items-center rounded-lg border border-line bg-surface px-4 text-sm font-semibold text-ink shadow-sm hover:bg-navy-50"
            >
              Voir les interventions
            </Link>
          </div>
        </div>
        <p className="mt-8 text-[10px] leading-5 text-muted">
          Prototype indépendant – non affilié à Uxello ou VINCI Energies.
        </p>
      </main>
    </div>
  );
}
