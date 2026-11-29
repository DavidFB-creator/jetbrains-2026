"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FOCO } from "@/components/ui/estilos";
import { useT } from "@/lib/i18n/cliente";
import type { Clave } from "@/lib/i18n/tipos";

/**
 * The three views of the class as tabs, in the same place on each of them: the class (the
 * alumnitos), live (the map, for during the lesson) and the summary (for afterwards). Separate
 * pages, one panel: one click from any of them to the others.
 */
const PESTANAS: { href: string; etiqueta: Clave }[] = [
  { href: "/profesor/clase", etiqueta: "profesor.pestanas.clase" },
  { href: "/profesor", etiqueta: "profesor.pestanas.directo" },
  { href: "/profesor/resumen", etiqueta: "profesor.pestanas.resumen" },
];

export function PestanasClase() {
  const t = useT();
  const ruta = usePathname();
  return (
    <nav aria-label={t("profesor.pestanas.label")} className="border-b border-zinc-200 print:hidden">
      <ul className="-mb-px flex gap-1">
        {PESTANAS.map((p) => {
          const activa = ruta === p.href;
          return (
            <li key={p.href}>
              <Link
                href={p.href}
                aria-current={activa ? "page" : undefined}
                className={`inline-block rounded-t-md border-b-2 px-4 py-2 text-base font-semibold transition-colors ${FOCO} ${
                  activa ? "border-sky-700 text-sky-800" : "border-transparent text-zinc-600 hover:border-zinc-300 hover:text-zinc-950"
                }`}
              >
                {t(p.etiqueta)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
