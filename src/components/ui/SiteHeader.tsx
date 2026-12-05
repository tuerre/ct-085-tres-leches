"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./kit";
import { LimaClock } from "./LimaClock";

const links = [
  { href: "/inspeccion", label: "Inspección", n: "01" },
  { href: "/reporte", label: "Reporte", n: "02" },
  { href: "/validar", label: "Validar", n: "03" },
];

/** Encabezado tipo panel de instrumento: marca, estado y navegación en monoespaciada. */
export function SiteHeader() {
  const path = usePathname();
  return (
    <header className="no-print sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur-md">
      <nav className="mx-auto grid h-14 max-w-6xl grid-cols-[auto_1fr_auto] items-center gap-4 px-4 md:border-x md:border-line md:px-6">
        <Link href="/" className="flex items-center gap-2.5 text-fg">
          <Logo />
          <span className="whitespace-nowrap text-[15px] font-semibold tracking-[-0.02em]">Toc Toc</span>
        </Link>
        <div className="hidden justify-center md:flex">
          <span className="eyebrow">Inspección acústica de cerámicas · v0.1</span>
        </div>
        <div className="flex items-center gap-5">
          <ul className="flex items-center gap-1 sm:gap-4">
            {links.map((l) => {
              const active = path?.startsWith(l.href);
              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={active ? "page" : undefined}
                    className={`eyebrow flex items-center gap-1.5 px-1.5 py-2 transition-colors hover:!text-fg ${active ? "!text-fg" : ""}`}
                  >
                    <span className={`hidden sm:inline ${active ? "text-accent" : "text-dim"}`}>{l.n}</span>
                    {l.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          <LimaClock className="hidden lg:block" />
        </div>
      </nav>
    </header>
  );
}
