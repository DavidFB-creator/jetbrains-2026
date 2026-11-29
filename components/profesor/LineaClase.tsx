"use client";

import { useSyncExternalStore } from "react";
import { useIdioma } from "@/lib/i18n/cliente";
import { LOCALE, type Idioma } from "@/lib/i18n/idiomas";
import type { T } from "@/lib/i18n/tipos";

// The line under «Mapa de la clase» (#258): today's date and how many students there are, in one line.
// The number comes from the map's own polling (MapaClase publishes it here), not from a second request.

let alumnos: number | null = null;
const avisos = new Set<() => void>();

/** MapaClase calls it with every answer of /api/clase/mapa (null while it loads). */
export function publicarAlumnos(n: number | null): void {
  if (n === alumnos) return;
  alumnos = n;
  for (const aviso of avisos) aviso();
}

function suscribir(aviso: () => void) {
  avisos.add(aviso);
  return () => {
    avisos.delete(aviso);
  };
}

/** «Sábado, 29 de noviembre»: the same string all day long, so it is a stable snapshot. */
export function fechaDeHoy(now: Date = new Date(), idioma: Idioma = "es"): string {
  const fecha = new Intl.DateTimeFormat(LOCALE[idioma], { weekday: "long", day: "numeric", month: "long" }).format(now);
  return fecha.charAt(0).toUpperCase() + fecha.slice(1);
}

/** «25 alumnos en clase». */
export function textoAlumnos(n: number, t: T): string {
  return t(n === 1 ? "profesor.comun.alumnosEnClaseUno" : "profesor.comun.alumnosEnClase", { n });
}

const sinCambios = () => () => {};

export function LineaClase() {
  const { idioma, t } = useIdioma();
  const n = useSyncExternalStore(suscribir, () => alumnos, () => null);
  // Only in the browser: the server does not know the teacher's day (and the page is prerendered).
  const hoy = useSyncExternalStore(sinCambios, () => fechaDeHoy(new Date(), idioma), () => null);
  if (hoy === null) return null;
  return (
    <p className="text-base text-zinc-700">
      {hoy}
      {n !== null && ` · ${textoAlumnos(n, t)}`}
    </p>
  );
}
