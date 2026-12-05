import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/ui/SiteHeader";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Toc Toc · Inspección acústica de cerámicas",
  description:
    "Golpea cada loseta, el navegador escucha y la compara con una loseta firme de referencia. Mapa de zonas sospechosas y reporte verificable.",
};

export const viewport: Viewport = {
  themeColor: "#0a0a09",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <SiteHeader />
        {/* Marco con líneas verticales visibles en escritorio (retícula de instrumento). */}
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col md:border-x md:border-line">{children}</main>
      </body>
    </html>
  );
}
