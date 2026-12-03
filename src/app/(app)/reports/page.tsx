import type { Metadata } from "next";
import { FileText, LockKeyhole } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  InlineNotice,
  PageHeader,
} from "@/components/ui";

export const metadata: Metadata = {
  title: "Rapports",
};

export default function ReportsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Restitution"
        title="Rapports d'intervention"
        description="Génération, téléchargement et archivage sécurisé des rapports PDF."
      />

      <div className="mb-6">
        <InlineNotice tone="info" title="Disponible au lot 5">
          La génération PDF, l&apos;archivage immuable et le téléchargement authentifié seront livrés
          avec le module de validation et de reporting. Aucun rapport factice n&apos;est présenté
          comme définitif.
        </InlineNotice>
      </div>

      <Card>
        <CardHeader>
          <CardTitle description="Structure cible du rapport professionnel.">Rapport cible</CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={<FileText className="size-5" aria-hidden="true" />}
            title="Génération PDF prévue au lot 5"
            description="Le rapport distinguera explicitement les contrôles conformes, non conformes, non applicables et non testés, ainsi que les anomalies, mesures, actions correctives, réserves et validations."
          />

          <div className="mx-auto mt-2 grid max-w-3xl gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-line bg-navy-50/60 p-3 text-xs leading-5 text-muted">
              <p className="font-bold text-navy-900">Contenu prévu</p>
              <p className="mt-1">
                Client, site, référence, techniciens, équipements, procédures, résultats, mesures,
                anomalies, photos, actions, validations et conclusion.
              </p>
            </div>
            <div className="rounded-lg border border-line bg-navy-50/60 p-3 text-xs leading-5 text-muted">
              <p className="flex items-center gap-1.5 font-bold text-navy-900">
                <LockKeyhole className="size-3.5" aria-hidden="true" />
                Sécurité et preuve
              </p>
              <p className="mt-1">
                Stockage privé, empreinte SHA-256, version archivée et téléchargement soumis aux
                permissions. Signature électronique simple, non qualifiée.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
