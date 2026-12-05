"use client";
import { useEffect, useState, type RefObject } from "react";

/**
 * `active`: el elemento está en pantalla y la pestaña visible (para pausar
 * animaciones que no se ven, por batería). `seen`: ya entró alguna vez
 * (para cargar algo pesado solo cuando hace falta).
 */
export function useInView(
  ref: RefObject<Element | null>,
  rootMargin = "0px",
  /** Valor inicial (true para lo que ya está en pantalla al cargar, como el hero). */
  initial = false,
): { active: boolean; seen: boolean } {
  const [inView, setInView] = useState(initial);
  const [seen, setSeen] = useState(initial);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        setInView(e.isIntersecting);
        if (e.isIntersecting) setSeen(true);
      },
      { rootMargin },
    );
    io.observe(el);
    const onVis = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVis);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [ref, rootMargin]);
  return { active: inView && visible, seen };
}
