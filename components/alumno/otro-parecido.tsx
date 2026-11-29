"use client";

import { useT } from "@/lib/i18n/cliente";
import Link from "next/link";
import { createContext, useContext, type ReactNode } from "react";
import { CargandoEnlace } from "@/components/ui/cargando-enlace";
import { FOCO } from "@/components/ui/estilos";
import { IconoFlecha } from "@/components/ui/iconos";
import { AnimoEjercicio } from "./animo";

type Parecido = {
  /** The reto of the bank «Otro parecido» opens (same typical error, not solved yet), or null. */
  retoId: string | null;
  /** The exercise on screen is a reto of the bank, not one of the class. */
  esReto: boolean;
};

const ParecidoContext = createContext<Parecido>({ retoId: null, esReto: false });

/**
 * «Otro parecido» (#262), for the panel of a correct answer. A context and not a prop: the panel
 * is three levels down (fix, predict, parsons), and only the page knows the bank.
 */
export function OtroParecidoProvider({ retoId, esReto, children }: Parecido & { children: ReactNode }) {
  return <ParecidoContext value={{ retoId, esReto }}>{children}</ParecidoContext>;
}

/** Whether the exercise on screen is a reto of the bank. */
export function useEsReto(): boolean {
  return useContext(ParecidoContext).esReto;
}

/**
 * Next to «Siguiente ejercicio»: another reto of the bank with the same typical error, with
 * another story. Without the name of the error (naming it is half the solution). Not shown
 * when there is no reto left to do.
 */
export function BotonOtroParecido() {
  const t = useT();
  const { retoId } = useContext(ParecidoContext);
  if (!retoId) return null;
  return (
    <Link
      href={`/alumno?reto=${encodeURIComponent(retoId)}`}
      className={`mt-3 inline-flex items-center gap-2 rounded-lg border border-emerald-700/40 bg-white px-3.5 py-2 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 ${FOCO}`}
    >
      {t("alumno.otroParecido")}
      <IconoFlecha className="size-4" />
      <CargandoEnlace />
    </Link>
  );
}

/**
 * «¿Cómo te ha ido con este ejercicio?» (#237) only for the class's exercises: the teacher reads it
 * next to the 8 of the class, and a reto of the bank is extra practice.
 */
export function AnimoSiEsDeClase({ exerciseId }: { exerciseId: string }) {
  const esReto = useEsReto();
  return esReto ? null : <AnimoEjercicio exerciseId={exerciseId} />;
}
