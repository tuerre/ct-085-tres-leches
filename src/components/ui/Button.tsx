import type { ButtonHTMLAttributes } from "react";
import Link from "next/link";
import { ArrowIcon } from "./kit";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const styles: Record<Variant, string> = {
  primary: "bg-fg text-bg hover:opacity-90 font-medium shadow-[0_8px_30px_-12px_var(--glow)]",
  secondary: "border border-line-strong bg-surface/60 text-fg backdrop-blur hover:border-accent/60 hover:bg-surface-2",
  ghost: "text-muted hover:text-fg",
  danger: "border border-bad/40 text-bad hover:bg-bad/10",
};

function cls(variant: Variant, size: "md" | "lg", className: string) {
  const sizing = size === "lg" ? "min-h-14 px-6 text-[15px]" : "min-h-11 px-5 text-sm";
  return `group inline-flex items-center justify-between gap-3 rounded-full transition-[background-color,border-color,opacity,transform] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-35 ${sizing} ${styles[variant]} ${className}`;
}

type Common = { variant?: Variant; size?: "md" | "lg"; arrow?: boolean };

/** Botón grande, pensado para el pulgar. Con `arrow` muestra una flecha a la derecha. */
export function Button({
  variant = "primary",
  size = "lg",
  arrow = false,
  className = "",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & Common) {
  return (
    <button {...props} className={cls(variant, size, `${arrow ? "" : "justify-center"} ${className}`)}>
      <span>{children}</span>
      {arrow && <ArrowIcon className="transition-transform group-hover:translate-x-0.5" />}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "lg",
  arrow = true,
  className = "",
  children,
}: Common & { href: string; className?: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={cls(variant, size, `${arrow ? "" : "justify-center"} ${className}`)}>
      <span>{children}</span>
      {arrow && <ArrowIcon className="transition-transform group-hover:translate-x-0.5" />}
    </Link>
  );
}
