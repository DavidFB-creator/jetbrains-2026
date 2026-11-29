"use client";

import { useEffect, useId, useState } from "react";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CABECERA_ISLA, CAMPO, FOCO, ISLA, TITULO_ISLA } from "@/components/ui/estilos";
import { useIdioma, useT } from "@/lib/i18n/cliente";
import { Boton } from "./Boton";
import { noteSession } from "./sesion";
import { apiError, nextSlotOn, slotProblems, WEEKDAY_KEYS, type OfficeHoursStatus, type Slot } from "./tutorias";

export type Feedback = { kind: "idle" } | { kind: "saved" } | { kind: "error"; message: string };

/** The office hours (#199): load them, add and remove slots, and save them all at once. */
export function HorarioTutorias() {
  const t = useT();
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [timeZone, setTimeZone] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>({ kind: "idle" });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/tutorias/horario", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as OfficeHoursStatus;
        if (!cancelled) {
          setSlots(data.slots);
          setTimeZone(data.timeZone);
        }
      })
      .catch(() => !cancelled && setLoadFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  function change(next: Slot[]) {
    setSlots(next);
    setFeedback({ kind: "idle" });
  }

  async function save() {
    if (!slots) return;
    setSaving(true);
    try {
      const res = await fetch("/api/clase/tutorias/horario", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slots }),
      });
      noteSession(res);
      if (!res.ok) {
        // The API's words as they come: «Hay tramos que se solapan.», «La hora de inicio…».
        setFeedback({ kind: "error", message: await apiError(res, t("profesor.tutorias.horario.falloGuardar")) });
        return;
      }
      const data = (await res.json()) as OfficeHoursStatus;
      setSlots(data.slots);
      setFeedback({ kind: "saved" });
    } catch {
      setFeedback({ kind: "error", message: t("profesor.comun.sinConexionOtraVez") });
    } finally {
      setSaving(false);
    }
  }

  return (
    <HorarioEditor
      slots={slots}
      loadFailed={loadFailed}
      timeZone={timeZone}
      saving={saving}
      feedback={feedback}
      onChange={change}
      onSave={save}
    />
  );
}

/**
 * What the teacher sees and edits (#330): the seven days of the week, each with its slots (from,
 * to, «Treu») and «+ Afegeix una franja». A slot that ends before it starts, or that overlaps
 * another of the same day, says so right there, and the timetable cannot be saved until it is
 * fixed. No requests here, so it can be tested on its own.
 */
export function HorarioEditor({
  slots,
  loadFailed = false,
  timeZone,
  saving = false,
  feedback,
  onChange,
  onSave,
}: {
  slots: Slot[] | null;
  loadFailed?: boolean;
  timeZone: string | null;
  saving?: boolean;
  feedback: Feedback;
  onChange: (slots: Slot[]) => void;
  onSave: () => void;
}) {
  const { idioma, t } = useIdioma();
  const titleId = useId();
  const baseId = useId();
  const dayName = (weekday: number) => {
    const key = WEEKDAY_KEYS[weekday - 1];
    if (!key) return "";
    // English keeps the capital («Monday»); Catalan and Spanish write it in lower case.
    return idioma === "en" ? t(key) : t(key).toLowerCase();
  };
  const update = (i: number, patch: Partial<Slot>) => onChange(slots!.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const problems = slots ? slotProblems(slots) : { orden: new Set<number>(), solape: new Set<number>() };
  const wrong = problems.orden.size + problems.solape.size > 0;

  return (
    <section aria-labelledby={titleId} className={ISLA}>
      <header className={CABECERA_ISLA}>
        <h2 id={titleId} className={TITULO_ISLA}>
          {t("profesor.tutorias.horario.titulo")}
        </h2>
        {timeZone && <p className="text-[13px] text-zinc-600">{t("profesor.tutorias.horario.servidor", { zona: timeZone })}</p>}
      </header>
      <div className="flex flex-col gap-4 p-4 sm:p-5">
        <p className="text-lg text-zinc-700">{t("profesor.tutorias.horario.texto")}</p>
        {slots === null ? (
          <p role="status" className="text-lg text-zinc-700">
            {loadFailed ? t("profesor.tutorias.horario.falloCarga") : t("profesor.tutorias.horario.cargando")}
          </p>
        ) : (
          <>
            {slots.length === 0 && <p className="text-lg font-semibold">{t("profesor.tutorias.horario.vacio")}</p>}
            {/* One row per day, Monday to Sunday: the day on the left, its slots on the right. */}
            <ul className="flex flex-col divide-y divide-zinc-200 border-y border-zinc-200">
              {WEEKDAY_KEYS.map((key, d) => {
                const weekday = d + 1;
                const own = slots.map((slot, i) => ({ slot, i })).filter(({ slot }) => slot.weekday === weekday);
                return (
                  <li key={key} className="grid gap-2 py-3 sm:grid-cols-[9rem_1fr] sm:items-start sm:gap-4">
                    <h3 className="text-lg font-semibold text-zinc-950 sm:pt-1.5">{t(key)}</h3>
                    <div className="flex flex-col items-start gap-2">
                      {own.length === 0 && <p className="text-base text-zinc-500 sm:pt-1.5">{t("profesor.tutorias.horario.sinTramos")}</p>}
                      {own.map(({ slot, i }) => {
                        const problem = problems.orden.has(i)
                          ? t("profesor.tutorias.horario.orden")
                          : problems.solape.has(i)
                            ? t("profesor.tutorias.horario.solape")
                            : null;
                        const errorId = `${baseId}-${i}-error`;
                        const field = `${CAMPO} w-32 text-lg font-normal tabular-nums ${problem ? "ring-2 ring-red-500" : ""}`;
                        return (
                          <div key={i} className="flex flex-col gap-1">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                              <label className="flex items-center gap-2 text-base font-semibold text-zinc-800">
                                {t("profesor.tutorias.horario.desde")}
                                <input
                                  type="time"
                                  value={slot.start}
                                  onChange={(e) => update(i, { start: e.target.value })}
                                  aria-invalid={problem ? true : undefined}
                                  aria-describedby={problem ? errorId : undefined}
                                  className={field}
                                />
                              </label>
                              <label className="flex items-center gap-2 text-base font-semibold text-zinc-800">
                                {t("profesor.tutorias.horario.hasta")}
                                <input
                                  type="time"
                                  value={slot.end}
                                  onChange={(e) => update(i, { end: e.target.value })}
                                  aria-invalid={problem ? true : undefined}
                                  aria-describedby={problem ? errorId : undefined}
                                  className={field}
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => onChange(slots.filter((_, j) => j !== i))}
                                className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-base`}
                              >
                                {t("profesor.tutorias.horario.quitar")}
                                <span className="sr-only">{t("profesor.tutorias.horario.quitarTramo", { dia: dayName(weekday) })}</span>
                              </button>
                            </div>
                            {problem && (
                              <p id={errorId} className="text-base font-medium text-red-700">
                                {problem}
                              </p>
                            )}
                          </div>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => onChange([...slots, nextSlotOn(slots, weekday)])}
                        className={`rounded-md px-1 py-1 text-base font-semibold text-sky-800 hover:underline ${FOCO}`}
                      >
                        <span aria-hidden>+ </span>
                        {t("profesor.tutorias.horario.anadir")}
                        <span className="sr-only">{t("profesor.tutorias.horario.anadirEn", { dia: dayName(weekday) })}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            {wrong && (
              <p role="alert" className="rounded-lg bg-red-50 p-3 text-lg text-red-800 ring-1 ring-red-200">
                {t("profesor.tutorias.horario.corrige")}
              </p>
            )}
            <div>
              <Boton type="button" inactive={saving || wrong} onClick={onSave} className={`${BOTON_PRIMARIO} px-5 py-2 text-lg`}>
                {saving ? t("profesor.tutorias.horario.guardando") : t("profesor.tutorias.horario.guardar")}
              </Boton>
            </div>
          </>
        )}
        {feedback.kind === "error" && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-lg text-red-800 ring-1 ring-red-200">
            {feedback.message}
          </p>
        )}
        <p role="status" className="text-lg text-emerald-800">
          {feedback.kind === "saved" ? t("profesor.tutorias.horario.guardado") : ""}
        </p>
      </div>
    </section>
  );
}
