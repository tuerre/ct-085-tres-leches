"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./kit";
import { LimaClock } from "./LimaClock";
import { ThemeToggle } from "./ThemeToggle";

const links = [
  { href: "/guia", label: "Guía", wide: false },
  { href: "/inspeccion", label: "Inspección", wide: false },
  { href: "/reporte", label: "Reporte", wide: false },
  // Página técnica: en pantallas angostas no entra en la barra.
  { href: "/validar", label: "Precisión", wide: true },
];

/** Encabezado ligero: marca, navegación, hora local (escritorio) y tema. */
export function SiteHeader() {
  const path = usePathname();
  return (
    <header className="no-print sticky top-0 z-40 px-3 pt-3 sm:px-4">
      <nav className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 rounded-full border border-line-strong bg-surface/80 pl-5 pr-2 shadow-[0_10px_40px_-20px_rgb(0_0_0/0.6)] backdrop-blur-xl">
        <Link href="/" className="flex items-center gap-2 text-fg">
          <Logo />
          <span className="hidden whitespace-nowrap text-[15px] font-semibold tracking-[-0.02em] min-[400px]:inline">Toc Toc</span>
        </Link>
        <div className="flex items-center gap-1.5 sm:gap-5">
          <ul className="flex items-center">
            {links.map((l) => {
              const active = path?.startsWith(l.href);
              return (
                <li key={l.href} className={l.wide ? "hidden sm:block" : undefined}>
                  <Link
                    href={l.href}
                    aria-current={active ? "page" : undefined}
                    className={`relative rounded-full px-2 py-1.5 text-[13px] transition-colors sm:px-3 ${
                      active ? "bg-surface-2 text-fg" : "text-muted hover:text-fg"
                    }`}
                  >
                    {l.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          <LimaClock className="hidden lg:block" />
          <ThemeToggle />
        </div>
      </nav>
    </header>
  );
}
