import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "UXELLO FIELD CONTROL — Prototype indépendant",
    template: "%s · UXELLO FIELD CONTROL",
  },
  description:
    "Prototype indépendant de gestion, contrôle et validation des interventions de protection incendie. Non affilié à Uxello ou VINCI Energies.",
  applicationName: "UXELLO FIELD CONTROL",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#123B70",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
