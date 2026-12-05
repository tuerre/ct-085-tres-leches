"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./kit";
import { LimaClock } from "./LimaClock";
import { ThemeToggle } from "./ThemeToggle";

const links = [
  { href: "/inspeccion", label: "Inspección" },
  { href: "/reporte", label: "Reporte" },
  { href: "/validar", label: "Validar" },
];

/** Encabezado ligero: marca, navegación, hora local (escritorio) y tema. */
export function SiteHeader() {
  const path = usePathname();
  const home = path === "/";
  return (
    <header
      className={`no-print sticky top-0 z-40 border-b transition-colors ${
        home ? "border-transparent bg-bg/60" : "border-line bg-bg/80"
      } backdrop-blur-xl`}
    >
      <nav className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-fg">
          <Logo />
          <span className="hidden whitespace-nowrap text-[15px] font-semibold tracking-[-0.02em] min-[400px]:inline">Toc Toc</span>
        </Link>
        <div className="flex items-center gap-1.5 sm:gap-5">
          <ul className="flex items-center">
            {links.map((l) => {
              const active = path?.startsWith(l.href);
              return (
                <li key={l.href}>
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
