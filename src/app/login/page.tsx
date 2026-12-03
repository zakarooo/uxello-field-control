import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ClipboardCheck, Flame, ShieldCheck, Waypoints } from "lucide-react";
import { Brand } from "@/components/brand";
import { PrototypeBanner } from "@/components/prototype-banner";
import { LoginForm } from "./login-form";
import { auth } from "@/server/auth";
import { env } from "@/lib/env";

export const metadata: Metadata = {
  title: "Connexion",
};

const envLabels: Record<string, string> = {
  dev: "Développement",
  test: "Tests",
  demo: "Démonstration",
};

export default async function LoginPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (session?.user) redirect("/dashboard");

  const envLabel = envLabels[env.APP_ENV] ?? "Développement";

  return (
    <div className="min-h-screen bg-canvas">
      <PrototypeBanner />
      <main className="grid min-h-[calc(100vh-2rem)] lg:grid-cols-[1.05fr_0.95fr]">
        <section className="relative hidden overflow-hidden bg-navy-950 px-10 py-12 text-white lg:flex lg:flex-col lg:justify-between xl:px-16">
          <div
            className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full border border-white/10"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-32 -left-20 size-[28rem] rounded-full border border-brand-500/20"
            aria-hidden="true"
          />
          <div className="relative">
            <Brand variant="light" />
            <div className="mt-16 max-w-lg">
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-brand-300">
                Prototype de démonstration
              </p>
              <h1 className="mt-4 text-balance text-4xl font-bold leading-tight tracking-tight xl:text-5xl">
                Piloter, contrôler et tracer les interventions incendie.
              </h1>
              <p className="mt-5 max-w-md text-sm leading-7 text-navy-200">
                Une vision unique du patrimoine, des ordres de travail, des contrôles terrain et des
                validations. Conçu pour les équipes d&apos;exploitation et de maintenance.
              </p>
            </div>

            <ul className="mt-10 space-y-4">
              {[
                {
                  icon: Flame,
                  title: "Toutes les familles de protection incendie",
                  text: "SSI, sprinkler, désenfumage, portes coupe-feu, moyens de secours.",
                },
                {
                  icon: ClipboardCheck,
                  title: "Contrôles et preuves traçables",
                  text: "Résultats, mesures, photos, anomalies et actions correctives.",
                },
                {
                  icon: ShieldCheck,
                  title: "Sécurité et permissions maîtrisées",
                  text: "Accès par rôle, périmètre d'entité et journal d'audit append-only.",
                },
              ].map((item) => (
                <li key={item.title} className="flex gap-3">
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-brand-300">
                    <item.icon className="size-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-5 text-navy-300">{item.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative mt-12 border-t border-white/10 pt-5 text-[10px] leading-5 text-navy-400">
            Prototype indépendant – non affilié à Uxello ou VINCI Energies. Les procédures, seuils et
            données présentés sont fictifs et doivent être validés par des experts compétents.
          </div>
        </section>

        <section className="flex flex-col justify-center px-5 py-10 sm:px-10 lg:px-14 xl:px-20">
          <div className="mx-auto w-full max-w-md">
            <div className="mb-8 lg:hidden">
              <Brand />
            </div>

            <div className="mb-7">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-navy-700 shadow-sm">
                <Waypoints className="size-3.5 text-brand-600" aria-hidden="true" />
                Environnement {envLabel}
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-navy-950 sm:text-3xl">
                Connexion à l&apos;espace de pilotage
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted">
                Accédez aux interventions et au patrimoine autorisés par votre rôle et votre
                périmètre.
              </p>
            </div>

            <LoginForm />

            <p className="mt-8 text-center text-[10px] leading-5 text-muted">
              UXELLO FIELD CONTROL · Prototype indépendant – non affilié à Uxello ou VINCI Energies.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
