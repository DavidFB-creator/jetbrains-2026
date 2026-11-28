"use client";

import { Kodee } from "@/components/ui/kodee";
import { loginUrl, useSessionExpired } from "./sesion";

/**
 * «La sesión de profesor ha caducado» (#161): a bar stuck to the top of the panel when the
 * refreshes start getting 401, instead of every block saying «Reintentando…» for ever.
 * role="alert": read out as soon as it appears. The data on screen stays as it was.
 */
export function SesionCaducada() {
  const expired = useSessionExpired();
  if (!expired) return null;
  return (
    <div
      role="alert"
      className="sticky top-0 z-10 -mx-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b-4 border-amber-500 bg-amber-50 px-6 py-3 text-amber-950 sm:-mx-10 sm:px-10 dark:border-amber-400 dark:bg-[#2a2213] dark:text-amber-100 print:hidden"
    >
      <Kodee pose="triste-2" size="sm" />
      <p className="flex-1 text-lg font-semibold">
        La sesión de profesor ha caducado: vuelve a entrar. Lo que ves no se está actualizando.
      </p>
      <a
        href={loginUrl()}
        className="rounded-md bg-amber-900 px-4 py-2 text-lg font-semibold text-white hover:bg-amber-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-900 focus-visible:ring-offset-2"
      >
        Volver a entrar
      </a>
    </div>
  );
}
