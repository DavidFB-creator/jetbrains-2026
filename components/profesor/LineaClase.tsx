"use client";

import { useSyncExternalStore } from "react";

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
export function fechaDeHoy(now: Date = new Date()): string {
  const fecha = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" }).format(now);
  return fecha.charAt(0).toUpperCase() + fecha.slice(1);
}

/** «25 alumnos en clase». */
export function textoAlumnos(n: number): string {
  return `${n} ${n === 1 ? "alumno" : "alumnos"} en clase`;
}

const sinCambios = () => () => {};

export function LineaClase() {
  const n = useSyncExternalStore(suscribir, () => alumnos, () => null);
  // Only in the browser: the server does not know the teacher's day (and the page is prerendered).
  const hoy = useSyncExternalStore(sinCambios, () => fechaDeHoy(), () => null);
  if (hoy === null) return null;
  return (
    <p className="text-base text-zinc-700 dark:text-zinc-300">
      {hoy}
      {n !== null && ` · ${textoAlumnos(n)}`}
    </p>
  );
}
