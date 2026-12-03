import type { Metadata } from "next";
import "./globals.css";
import { AGENCY_NAME } from "@/lib/config";

export const metadata: Metadata = {
  title: `Onboarding — ${AGENCY_NAME}`,
  description: `Démarrer avec ${AGENCY_NAME} : accès et infos pour lancer vos campagnes.`,
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
