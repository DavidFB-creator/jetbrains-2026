"use client";

import { TextoConCodigo } from "@/components/ui/texto-con-codigo";
import { useState } from "react";
import { Kodee } from "@/components/ui/kodee";
import { CODIGO, FOCO, ISLA } from "@/components/ui/estilos";
import type { ClassSummaryWithPlan } from "@/lib/clase/resumen-servidor";
import type { SummaryStudent } from "@/lib/clase/resumen";
import type { ExerciseType } from "@/lib/types";
import { hideName } from "./alias";
import { Cuenta, TITULO_SECCION } from "./Seccion";
import { FichaAlumno } from "./FichaAlumno";
import { formatClock } from "./LoHeExplicado";
import { useStudentName } from "./modo-proyector";
import { usePolling } from "./use-polling";
import { useIdioma, useT } from "@/lib/i18n/cliente";
import { LOCALE } from "@/lib/i18n/idiomas";
import type { Clave, T } from "@/lib/i18n/tipos";

// This page describes what happened in the class; it never tells the teacher what to do.

const TYPE_LABEL: Record<ExerciseType, Clave> = {
  fix: "profesor.resumen.tipo.fix",
  predict: "profesor.resumen.tipo.predict",
  parsons: "profesor.resumen.tipo.parsons",
};

/** A small label (status of an error, type of the warm-up). */
const CHIP = "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-semibold";

/** A section with nothing to show: a quiet dashed box. */
const VACIO = "rounded-xl border border-dashed border-zinc-300 bg-white/60 px-5 py-4 text-lg text-zinc-700";

type NameOf =(student: { id: string; name: string }) => string;

/** End-of-class summary (#101). Loaded in the browser so projector mode never sends a real name in the HTML. */
export function ResumenClase() {
  const { idioma, t } = useIdioma();
  const status = usePolling<ClassSummaryWithPlan>("/api/clase/resumen");
  const data = status.kind === "ready" ? status.data : null;
  const nameOf = useStudentName(data ? data.perStudent.map((s) => s.id) : []);
  const [selected, setSelected] = useState<{ id: string; name: string } | null>(null);

  if (status.kind === "loading") {
    return (
      <p className="text-xl text-zinc-700" role="status">
        {status.failed ? t("profesor.comun.sinServidor") : t("profesor.resumen.cargando")}
      </p>
    );
  }
  const summary = status.data;
  const day = status.updatedAt.toLocaleDateString(LOCALE[idioma], {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-1">
        <p className="text-xl text-zinc-700">{t("profesor.resumen.claseDel", { dia: day })}</p>
        {status.error && <p className="text-base text-zinc-600 print:hidden">{t("profesor.resumen.sinConexion")}</p>}
      </div>

      {summary.students === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-zinc-300 bg-white/60 p-8">
          <p className="text-2xl font-bold text-zinc-950">{t("profesor.resumen.vacioTitulo")}</p>
          <p className="mt-2 max-w-3xl text-lg text-zinc-700">
            {t("profesor.resumen.vacioTexto")}
          </p>
        </div>
      ) : (
        <>
          <Alumnos summary={summary} nameOf={nameOf} onOpen={setSelected} />
          <Errores summary={summary} />
          <Manana summary={summary} nameOf={nameOf} />
          <PorAlumno summary={summary} nameOf={nameOf} onOpen={setSelected} />
        </>
      )}

      {selected && <FichaAlumno key={selected.id} student={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

/** A block of the summary: just its title, like the panel's (#302: no icon tiles). */
function Section({ id, title, children }: { id: string; title: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3 break-inside-avoid-page">
      <h2 id={id} className={TITULO_SECCION}>
        {title}
      </h2>
      {children}
    </section>
  );
}


/**
 * The class's students, like the panel's map: the title with the number, then who needs support
 * and who is ahead, as names to open their card. No figure cards.
 */
function Alumnos({ summary, nameOf, onOpen }: { summary: ClassSummaryWithPlan; nameOf: NameOf; onOpen: (s: { id: string; name: string }) => void }) {
  const t = useT();
  return (
    <Section id="resumen-alumnos" title={<>{t("profesor.resumen.alumnos")} <Cuenta n={summary.students} /></>}>
      <div className={`grid gap-6 ${ISLA} p-5 md:grid-cols-2`}>
        <Grupo titulo={t("profesor.secciones.apoyo")} lista={summary.needsSupport} nameOf={nameOf} onOpen={onOpen} />
        <Grupo titulo={t("profesor.mapa.sobrados")} lista={summary.ahead} nameOf={nameOf} onOpen={onOpen} />
      </div>
    </Section>
  );
}

function Grupo({ titulo, lista, nameOf, onOpen }: {
  titulo: string;
  lista: { id: string; name: string }[];
  nameOf: NameOf;
  onOpen: (s: { id: string; name: string }) => void;
}) {
  const t = useT();
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-lg font-semibold text-zinc-950">
        {titulo} <Cuenta n={lista.length} />
      </h3>
      {lista.length === 0 ? (
        <p className="text-base text-zinc-600">{t("profesor.resumen.nadie")}</p>
      ) : (
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {lista.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => onOpen(s)}
                className={`rounded text-base text-zinc-900 underline decoration-zinc-400 decoration-2 underline-offset-4 hover:decoration-sky-700 ${FOCO}`}
              >
                {nameOf(s)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Errores({ summary }: { summary: ClassSummaryWithPlan }) {
  const { idioma, t } = useIdioma();
  return (
    <Section id="resumen-errores" title={t("profesor.resumen.errores")}>
      {summary.errors.length === 0 ? (
        <div className="flex items-center gap-3">
          <Kodee pose="relajado" size="sm" />
          <p className={VACIO}>{t("profesor.resumen.sinErrores")}</p>
        </div>
      ) : (
        // On a phone the four columns do not fit: the table scrolls inside its box, not the page.
        <div className={`${ISLA} overflow-x-auto`}>
          <table className="w-full border-collapse text-left text-lg">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-base text-zinc-700">
                <th scope="col" className="px-5 py-3 font-semibold">
                  {t("profesor.resumen.colError")}
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  {t("profesor.resumen.colTuvieron")}
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  {t("profesor.resumen.colSiguen")}
                </th>
                <th scope="col" className="px-5 py-3 font-semibold">
                  {t("profesor.resumen.colExplicado")}
                </th>
              </tr>
            </thead>
            <tbody>
              {summary.errors.map((e) => (
                <tr key={e.category} className="border-t border-zinc-200 align-top first:border-t-0">
                  <th scope="row" className="px-5 py-3.5 font-semibold text-zinc-950">
                    <TextoConCodigo>{e.name}</TextoConCodigo>
                  </th>
                  <td className="px-4 py-3.5 text-right text-xl font-bold tabular-nums">{e.had}</td>
                  <td className="px-4 py-3.5 text-right text-xl font-bold tabular-nums">{e.still}</td>
                  <td className="px-5 py-3.5 text-base">
                    {e.mark ? (
                      <span className={`${CHIP} bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200`}>
                        <span>
                          {t(e.mark.solved === 1 ? "profesor.resumen.explicadoUno" : "profesor.resumen.explicado", {
                            hora: formatClock(e.mark.explainedAt, idioma),
                            resueltos: e.mark.solved,
                            total: e.mark.total,
                          })}
                        </span>
                      </span>
                    ) : (
                      <span className={`${CHIP} bg-zinc-100 text-zinc-700 ring-1 ring-zinc-200`}>
                        {t("profesor.resumen.sinMarcar")}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

function Manana({ summary, nameOf }: { summary: ClassSummaryWithPlan; nameOf: NameOf }) {
  const t = useT();
  const plan = summary.plan;
  // The AI's text may cite a student: in projector mode, swap every name for its alias.
  const clean = (text: string) =>
    summary.perStudent.reduce((acc, s) => {
      const shown = nameOf(s);
      return shown === s.name ? acc : hideName(acc, s.name, shown);
    }, text);
  return (
    <Section id="resumen-manana" title={t("profesor.secciones.manana")}>
      {!plan ? (
        <p className={VACIO}>{t("profesor.resumen.sinPlan")}</p>
      ) : (
        <div className={`flex flex-col gap-3 ${ISLA} border-t-[3px] border-t-sky-600 p-6`}>
          <p className={`${CHIP} w-fit bg-sky-50 text-sky-800 ring-1 ring-sky-200`}>
            {t("profesor.resumen.aprobado", { tipo: TYPE_LABEL[plan.type as ExerciseType] ? t(TYPE_LABEL[plan.type as ExerciseType]) : plan.type })}
          </p>
          <p className="text-2xl font-bold">{clean(plan.title)}</p>
          <p className="text-lg text-zinc-900">
            <TextoConCodigo>{clean(plan.statement)}</TextoConCodigo>
          </p>
          <pre
            className={`overflow-x-auto rounded-lg border border-zinc-300 bg-zinc-50 p-4 ${CODIGO} text-base text-zinc-900`}
          >
            {plan.code}
          </pre>
          {plan.teacherNotes && (
            <p className="text-lg text-zinc-900">
              <span className="font-semibold">{t("profesor.resumen.notas")}</span> {clean(plan.teacherNotes)}
            </p>
          )}
        </div>
      )}
    </Section>
  );
}

function hardestText(student: SummaryStudent, t: T): string {
  const h = student.hardest;
  if (!h) return t("profesor.ficha.sinEmpezarNinguno");
  if (h.solved && h.attempts <= 1) return t("profesor.resumen.primera");
  // #307: one sentence per case, not ««X» (3 intentos, sin resolver)».
  return t(h.solved ? "profesor.resumen.costadoResuelto" : "profesor.resumen.costado", { titulo: h.title, intentos: h.attempts });
}

function PorAlumno({
  summary,
  nameOf,
  onOpen,
}: {
  summary: ClassSummaryWithPlan;
  nameOf: NameOf;
  onOpen: (student: { id: string; name: string }) => void;
}) {
  const t = useT();
  return (
    <Section id="resumen-alumnos" title={t("profesor.resumen.porAlumno")}>
      <ul className={`flex flex-col divide-y divide-zinc-200 ${ISLA}`}>
        {/* By what is shown: alphabetical, or Alumno 1, 2, 3… in projector mode (the order of the real names would hint at them). */}
        {[...summary.perStudent]
          .sort((a, b) => nameOf(a).localeCompare(nameOf(b), "es", { numeric: true }))
          .map((s) => (
            <li key={s.id} className="flex flex-col gap-2 px-5 py-4 break-inside-avoid sm:flex-row sm:gap-6">
              <span className="flex shrink-0 flex-col gap-1 sm:w-56">
                <button
                  type="button"
                  onClick={() => onOpen(s)}
                  title={t("profesor.resumen.abrirFicha")}
                  className={`w-fit rounded text-left text-lg font-semibold text-sky-800 underline decoration-sky-800/40 decoration-2 underline-offset-4 hover:text-sky-950 hover:decoration-sky-950 print:no-underline ${FOCO}`}
                >
                  {nameOf(s)}
                </button>
                {/* Text only, no bar: bars one under another invite comparing students
                    if the summary is projected (product line: no rankings or comparisons). */}
                <span className="text-base text-zinc-700 tabular-nums">
                  {t("profesor.resumen.resueltosDe", { n: s.solved, total: summary.exercises })}
                </span>
              </span>
              <span className="text-lg text-zinc-900">
                {hardestText(s, t)}
                {s.error && (
                  <span className="text-zinc-700">
                    <TextoConCodigo>{t("profesor.resumen.errorRepetido", { error: s.error })}</TextoConCodigo>
                  </span>
                )}
              </span>
            </li>
          ))}
      </ul>
    </Section>
  );
}
