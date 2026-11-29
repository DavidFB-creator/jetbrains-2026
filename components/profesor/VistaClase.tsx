"use client";

import { Alumnito } from "@/components/ui/alumnito";
import { ISLA } from "@/components/ui/estilos";
import type { Apariencia } from "@/lib/alumnitos/apariencia";
import type { ClassMap, MapStudent } from "@/lib/clase/mapa";
import { useT } from "@/lib/i18n/cliente";
import { Cuenta, TITULO_SECCION } from "./Seccion";
import { usePolling } from "./use-polling";

/** GET /api/clase/mapa also brings each student's alumnito (#214). */
type StudentLook = MapStudent & { appearance?: Apariencia };

/** A student who has not chosen an alumnito yet: the plain Kodee. */
const NEUTRO: Apariencia = { color: "morado", sombrero: null, cuello: null, zapatos: null, mano: null };

/** The whole class at a glance, ClassDojo style: every student's alumnito, big, with their name under it. Never in projector mode: real names and alumnitos always. */
export function VistaClase() {
  const t = useT();
  const status = usePolling<ClassMap>("/api/clase/mapa");
  const students = status.kind === "ready" ? (status.data.students as StudentLook[]) : [];

  if (status.kind === "loading") {
    return (
      <p className="text-2xl text-zinc-700" role="status">
        {status.failed ? t("profesor.mapa.sinServidor") : t("profesor.clase.cargando")}
      </p>
    );
  }
  if (students.length === 0) return <p className="text-2xl text-zinc-700">{t("profesor.clase.vacio")}</p>;

  return (
    <section aria-labelledby="clase-alumnos" className="flex flex-col gap-3">
      {/* The number of students like the panel's sections: «Alumnes (24)». */}
      <h2 id="clase-alumnos" className={TITULO_SECCION}>
        {t("profesor.resumen.alumnos")} <Cuenta n={students.length} />
      </h2>
    <ul className="grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-8">
      {students.map((s) => (
        <li key={s.id} className={`${ISLA} flex flex-col items-center gap-2 p-3`}>
          <Alumnito apariencia={s.appearance ?? NEUTRO} size="lg" className="h-auto w-full max-w-40" />
          <span className="w-full truncate text-center text-lg font-semibold text-zinc-900">{s.name}</span>
        </li>
      ))}
    </ul>
    </section>
  );
}
