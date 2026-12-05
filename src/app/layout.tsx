import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { InlineScript } from "@/components/ui/InlineScript";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { THEME_SCRIPT } from "@/lib/themeScript";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Toc Toc · Inspección acústica de cerámicas",
  description:
    "Golpea cada loseta, el navegador escucha y la compara con una loseta firme de referencia. Mapa de zonas sospechosas y reporte verificable.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0a0a09" },
    { media: "(prefers-color-scheme: light)", color: "#f3f2ed" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: el script de tema cambia data-theme antes de que React hidrate.
    <html lang="es" data-theme="dark" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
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
