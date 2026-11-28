import { cookies } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import { findStudent } from "@/app/alumno/datos";
import { ElegirEntrada, SIN_SESION, type Sesiones } from "@/components/alumno/portada";
import { BARRA, CABECERA_ISLA, FOCO, FONDO, ISLA, TITULO_ISLA } from "@/components/ui/estilos";
import { fuenteTexto } from "@/components/ui/fuentes";
import { IconoTutor, LogoRadar } from "@/components/ui/iconos";
import { RadarIlustracion } from "@/components/ui/radar";
import { getFamily } from "@/lib/familia/servidor";
import { PROFESOR_COOKIE, profesorCode, validSession } from "@/lib/profesor/acceso";
import { getStudentId } from "@/lib/session";
import { BotonTema } from "@/components/ui/tema";
import { ScriptTema } from "@/components/ui/tema-script";
import { TIPOS } from "@/components/alumno/tipos";

const QUE_HACES = [
  { tipo: TIPOS.fix, texto: "Encuentra el fallo y cambia lo mínimo para que funcione." },
  { tipo: TIPOS.predict, texto: "Lee el programa sin ejecutarlo y di qué imprimirá." },
  { tipo: TIPOS.parsons, texto: "Pon las líneas en orden y con la sangría correcta." },
];

/** The three choices, with «Seguir como …» for the sessions this browser already has. */
async function EntradaConSesion() {
  await connection();
  return <ElegirEntrada sesiones={await sesiones()} />;
}

/**
 * Student (studentId cookie and the student still exists), teacher (a signed cookie that has
 * not expired; without one, the code is not even looked up) and family (a cookie whose code is
 * still active, see lib/familia/servidor.ts).
 */
async function sesiones(): Promise<Sesiones> {
  const now = Date.now();
  const [store, studentId, family] = await Promise.all([cookies(), getStudentId(), getFamily(now)]);
  const alumno = studentId ? await findStudent(studentId) : null;
  const hijo = family ? (family.studentId === alumno?.id ? alumno : await findStudent(family.studentId)) : null;
  const token = store.get(PROFESOR_COOKIE)?.value;
  return {
    alumno: alumno?.name ?? null,
    profe: token ? validSession(token, profesorCode(), now) : false,
    familia: hijo?.name ?? null,
  };
}

export default function Home() {
  return (
    // data-theme is set by ScriptTema (or the switch) before React hydrates: suppressHydrationWarning.
    <main
      data-tema-raiz
      suppressHydrationWarning
      className={`relative flex flex-1 flex-col overflow-hidden ${FONDO} ${fuenteTexto.className}`}
    >
      <ScriptTema />
      <header className={BARRA}>
        <div className="mx-auto flex w-full max-w-5xl items-center gap-3 px-4 py-2.5 sm:px-6">
          <LogoRadar className="size-7" />
          <span className="flex-1 text-sm font-semibold">Radar de clase</span>
          <BotonTema />
        </div>
        <div aria-hidden className="h-0.5 bg-linear-to-r from-sky-700 via-sky-400 to-cyan-300" />
      </header>

      {/* The app's radar, big, behind the form: a class with exercises of every kind on it. */}
      <RadarIlustracion
        className="pointer-events-none absolute top-1/2 -right-56 hidden size-[46rem] -translate-y-1/2 md:block lg:-right-32"
        blips={[
          { angulo: 28, distancia: 0.62, color: TIPOS.fix.blip },
          { angulo: 64, distancia: 0.35, color: TIPOS.predict.blip },
          { angulo: 112, distancia: 0.8, color: TIPOS.parsons.blip },
          { angulo: 158, distancia: 0.52, color: TIPOS.fix.blip },
          { angulo: 205, distancia: 0.74, color: "#10b981" },
          { angulo: 250, distancia: 0.3, color: TIPOS.predict.blip },
          { angulo: 300, distancia: 0.66, color: TIPOS.parsons.blip },
          { angulo: 338, distancia: 0.86, color: "#10b981" },
        ]}
      />
      <div className="relative mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-8 px-4 py-8 sm:px-6 md:flex-row md:items-center md:gap-16 md:py-10">
        {/* On phones this column dissolves (`contents`) so the form comes right after the title,
            and the list of what you do goes last: entering is what matters on a small screen. */}
        <div className="contents md:flex md:max-w-xl md:flex-col md:gap-6">
          <div className="flex flex-col gap-3">
            {/* On phones the big radar does not fit behind the form: a small one on top. */}
            <RadarIlustracion
              className="size-24 md:hidden"
              blips={[
                { angulo: 40, distancia: 0.6, color: TIPOS.fix.blip },
                { angulo: 140, distancia: 0.75, color: TIPOS.predict.blip },
                { angulo: 250, distancia: 0.5, color: TIPOS.parsons.blip },
              ]}
            />
            <p className="text-sm font-semibold text-sky-800 dark:text-sky-300">Clase de Python</p>
            <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl">Radar de clase</h1>
            <p className="text-lg text-zinc-700 dark:text-zinc-300">
              Practica con programas de verdad. Nunca escribes desde cero: arreglas, predices u ordenas código.
            </p>
          </div>

          <ul className="order-last flex flex-col gap-3 md:order-none">
            {QUE_HACES.map(({ tipo, texto }) => (
              <li key={tipo.label} className="flex items-start gap-3">
                <span className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md ${tipo.chip}`}>
                  <tipo.Icon className="size-4" />
                </span>
                <p className="text-sm text-zinc-700 dark:text-zinc-300">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">{tipo.label}.</span> {texto}
                </p>
              </li>
            ))}
            <li className="flex items-start gap-3">
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-200">
                <IconoTutor className="size-4" />
              </span>
              <p className="text-sm text-zinc-700 dark:text-zinc-300">
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">Un tutor a tu lado.</span> Si te
                atascas, te guía con preguntas y pistas. Nunca te da la solución.
              </p>
            </li>
          </ul>
        </div>

        <section aria-labelledby="entrar" className={`w-full max-w-md shrink-0 ${ISLA}`}>
          <div className={CABECERA_ISLA}>
            <h2 id="entrar" className={TITULO_ISLA}>
              ¿Quién eres?
            </h2>
          </div>
          <div className="p-3 sm:p-5">
            {/* The page stays static; who already has a session is read per visit (#220). */}
            <Suspense fallback={<ElegirEntrada sesiones={SIN_SESION} />}>
              <EntradaConSesion />
            </Suspense>
          </div>
        </section>
      </div>
      {/* Kodee's licence asks for credit (#208); also in the README. */}
      <p className="relative mx-auto w-full max-w-5xl px-4 pb-4 text-xs text-zinc-600 sm:px-6 dark:text-zinc-400">
        Kodee, la mascota de Kotlin, es de JetBrains s.r.o. y tiene licencia{" "}
        <a
          href="https://creativecommons.org/licenses/by/4.0/"
          rel="license"
          className={`rounded underline underline-offset-2 hover:text-zinc-900 dark:hover:text-zinc-100 ${FOCO}`}
        >
          CC BY 4.0
        </a>
        .
      </p>
    </main>
  );
}
