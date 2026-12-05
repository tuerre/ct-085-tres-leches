import type { Metadata, Viewport } from "next";
import { Geist, Inter, JetBrains_Mono, Newsreader } from "next/font/google";
import "./globals.css";
import { InlineScript } from "@/components/ui/InlineScript";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { THEME_SCRIPT } from "@/lib/themeScript";

// Misma familia tipográfica que hackaton.aecode.ai: Inter, serif ligera para titulares y JetBrains Mono.
const sans = Inter({ variable: "--font-sans-base", subsets: ["latin"] });
const serif = Newsreader({ variable: "--font-serif", subsets: ["latin"], weight: ["300", "400"] });
const mono = JetBrains_Mono({ variable: "--font-mono-base", subsets: ["latin"] });
const brand = Geist({ variable: "--font-brand-base", subsets: ["latin"], weight: "600" });

export const metadata: Metadata = {
  title: "Toc Toc · Inspección acústica de cerámicas",
  description:
    "Golpea cada loseta, el navegador escucha y la compara con una loseta firme de referencia. Mapa de zonas sospechosas y reporte verificable.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#050507" },
    { media: "(prefers-color-scheme: light)", color: "#f5f4fb" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: el script de tema cambia data-theme antes de que React hidrate.
    <html lang="es" data-theme="dark" suppressHydrationWarning className={`${sans.variable} ${serif.variable} ${mono.variable} ${brand.variable} h-full antialiased`}>
      <head>
        <InlineScript html={THEME_SCRIPT} />
      </head>
      <body className="flex min-h-full flex-col">
        <SiteHeader />
        <main className="flex w-full flex-1 flex-col">{children}</main>
      </body>
    </html>
  );
}
