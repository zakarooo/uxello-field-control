import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Vision FIELD CONTROL — Prototype indépendant",
    template: "%s · Vision FIELD CONTROL",
  },
  description:
    "Prototype indépendant de gestion, contrôle et validation des interventions de protection incendie. Données et procédures fictives.",
  applicationName: "Vision FIELD CONTROL",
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
