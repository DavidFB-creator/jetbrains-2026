"use client";

import { useState } from "react";
import { Kodee } from "@/components/ui/kodee";
import { CODIGO, FOCO, ISLA } from "@/components/ui/estilos";
import { IconoCalendario, IconoCheck, IconoCifras, IconoGrupo, IconoReloj } from "@/components/ui/iconos";
import type { ClassSummaryWithPlan } from "@/lib/clase/resumen-servidor";
import type { SummaryStudent } from "@/lib/clase/resumen";
import type { ExerciseType } from "@/lib/types";
import { hideName } from "./alias";
import { DescargarCsv } from "./DescargarCsv";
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
    <div className="flex flex-col gap-12">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <p className="flex items-start gap-2.5 text-xl text-zinc-700">
          <IconoReloj className="mt-1 size-5 shrink-0 text-zinc-500 print:hidden" />
          <span>
            {t("profesor.resumen.claseDel", { dia: day, hora: formatClock(status.updatedAt.toISOString(), idioma) })}
            {status.error && <span className="print:hidden">{t("profesor.resumen.sinConexion")}</span>}
          </span>
        </p>
        {summary.students > 0 && <DescargarCsv nameOf={nameOf} />}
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
          <Cifras summary={summary} nameOf={nameOf} />
          <Errores summary={summary} />
          <Manana summary={summary} nameOf={nameOf} />
          <PorAlumno summary={summary} nameOf={nameOf} onOpen={setSelected} />
        </>
      )}

      {selected && <FichaAlumno key={selected.id} student={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function Section({
  id,
  title,
  icon,
  children,
}: {
  id: string;
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 break-inside-avoid-page">
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-lg bg-sky-100 text-sky-800 ring-1 ring-sky-200 print:hidden"
        >
          {icon}
        </span>
        <h2 id={id} className="text-3xl font-bold tracking-tight text-zinc-950">
          {title}
        </h2>
      </div>
      {children}
    </section>
  );
}

const names = (list: { id: string; name: string }[], nameOf: NameOf, t: T) =>
  list.length === 0 ? t("profesor.resumen.nadie") : list.map(nameOf).join(", ");

function Cifras({ summary, nameOf }: { summary: ClassSummaryWithPlan; nameOf: NameOf }) {
  const t = useT();
  const cells = summary.students * summary.exercises;
  return (
    <Section id="resumen-cifras" title={t("profesor.resumen.cifras")} icon={<IconoCifras />}>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Figure
          label={summary.students === 1 ? t("profesor.vista.alumnoUno") : t("profesor.vista.alumnos")}
          value={summary.students}
          accent="border-t-sky-600"
        />
        <Figure
          label={t("profesor.resumen.resueltos", { celdas: cells, n: summary.exercises })}
          value={summary.solved}
          accent="border-t-emerald-600"
          share={cells > 0 ? summary.solved / cells : undefined}
        />
        <Figure
          label={t("profesor.resumen.apoyo")}
          value={summary.needsSupport.length}
          detail={names(summary.needsSupport, nameOf, t)}
          accent="border-t-red-600"
        />
        <Figure
          label={t("profesor.resumen.sobrados")}
          value={summary.ahead.length}
          detail={names(summary.ahead, nameOf, t)}
          accent="border-t-teal-600"
        />
      </dl>
    </Section>
  );
}

function Figure({
  label,
  value,
  detail,
  accent,
  share,
}: {
  label: string;
  value: number;
  detail?: string;
  /** Colour of the top stripe (`border-t-…`). */
  accent: string;
  /** 0 to 1: drawn as a bar under the number (the label already says it in words). */
  share?: number;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${ISLA} border-t-[3px] p-5 ${accent}`}>
      <dt className="order-2 text-lg font-medium text-zinc-700">{label}</dt>
      <dd className="order-1 text-5xl font-bold leading-none tabular-nums text-zinc-950">{value}</dd>
      {share !== undefined && (
        <dd aria-hidden className="order-3 mt-1 h-2 overflow-hidden rounded-full bg-zinc-200 print:hidden">
          <span className="block h-full rounded-full bg-emerald-600" style={{ width: `${Math.round(share * 100)}%` }} />
        </dd>
      )}
      {detail && <dd className="order-3 text-base text-zinc-800">{detail}</dd>}
    </div>
  );
}

function Errores({ summary }: { summary: ClassSummaryWithPlan }) {
  const { idioma, t } = useIdioma();
  return (
    <Section id="resumen-errores" title={t("profesor.resumen.errores")} icon={<IconoGrupo />}>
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
                    {e.name}
                  </th>
                  <td className="px-4 py-3.5 text-right text-xl font-bold tabular-nums">{e.had}</td>
                  <td className="px-4 py-3.5 text-right text-xl font-bold tabular-nums">{e.still}</td>
                  <td className="px-5 py-3.5 text-base">
                    {e.mark ? (
                      <span className={`${CHIP} bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200`}>
                        <IconoCheck className="size-4 shrink-0 print:hidden" />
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
    <Section id="resumen-manana" title={t("profesor.secciones.manana")} icon={<IconoCalendario />}>
      {!plan ? (
        <p className={VACIO}>{t("profesor.resumen.sinPlan")}</p>
      ) : (
        <div className={`flex flex-col gap-3 ${ISLA} border-t-[3px] border-t-sky-600 p-6`}>
          <p className={`${CHIP} w-fit bg-sky-50 text-sky-800 ring-1 ring-sky-200`}>
            {t("profesor.resumen.aprobado", { tipo: TYPE_LABEL[plan.type as ExerciseType] ? t(TYPE_LABEL[plan.type as ExerciseType]) : plan.type })}
          </p>
          <p className="text-2xl font-bold">{clean(plan.title)}</p>
          <p className="text-lg text-zinc-900">{clean(plan.statement)}</p>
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
  const intentos = `${h.attempts} ${t(h.attempts === 1 ? "profesor.mapa.intentoUno" : "profesor.mapa.intentos")}`;
  const estado = h.solved ? t("profesor.resumen.resuelto") : t("profesor.resumen.sinResolver");
  return t("profesor.resumen.costado", { titulo: h.title, intentos, estado });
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
    <Section id="resumen-alumnos" title={t("profesor.resumen.porAlumno")} icon={<IconoGrupo />}>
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
                {s.error && <span className="text-zinc-700">{t("profesor.resumen.errorRepetido", { error: s.error })}</span>}
              </span>
            </li>
          ))}
      </ul>
    </Section>
  );
}
