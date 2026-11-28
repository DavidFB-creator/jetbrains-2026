"use client";

import { useEffect, useId, useState } from "react";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CABECERA_ISLA, CAMPO, ISLA, TITULO_ISLA } from "@/components/ui/estilos";
import { Boton } from "./Boton";
import { noteSession } from "./sesion";
import { apiError, nextSlot, WEEKDAY_NAMES, type OfficeHoursStatus, type Slot } from "./tutorias";

export type Feedback = { kind: "idle" } | { kind: "saved" } | { kind: "error"; message: string };

/** The office hours (#199): load them, add and remove slots, and save them all at once. */
export function HorarioTutorias() {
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
        setFeedback({ kind: "error", message: await apiError(res, "No se ha podido guardar el horario.") });
        return;
      }
      const data = (await res.json()) as OfficeHoursStatus;
      setSlots(data.slots);
      setFeedback({ kind: "saved" });
    } catch {
      setFeedback({ kind: "error", message: "No hay conexión con el servidor. Inténtalo otra vez." });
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

/** What the teacher sees and edits. No requests here, so it can be tested on its own. */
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
  const titleId = useId();
  const update = (i: number, patch: Partial<Slot>) => onChange(slots!.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  return (
    <section aria-labelledby={titleId} className={ISLA}>
      <header className={CABECERA_ISLA}>
        <h2 id={titleId} className={TITULO_ISLA}>
          Horario de tutorías
        </h2>
        {timeZone && <p className="text-[13px] text-zinc-600 dark:text-zinc-400">Hora del servidor ({timeZone})</p>}
      </header>
      <div className="flex flex-col gap-4 p-5">
        <p className="text-lg text-zinc-700 dark:text-zinc-300">
          Los alumnos y las familias solo pueden escribirte en estos tramos.
        </p>
        {slots === null ? (
          <p role="status" className="text-lg text-zinc-700 dark:text-zinc-300">
            {loadFailed ? "No se ha podido cargar el horario. Recarga la página." : "Cargando el horario…"}
          </p>
        ) : (
          <>
            {slots.length === 0 ? (
              <p className="text-lg font-semibold">Todavía no hay ningún tramo: nadie puede escribirte.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {slots.map((slot, i) => (
                  <li key={i} className="flex flex-wrap items-end gap-3">
                    <label className="flex flex-col gap-1 text-base font-semibold">
                      Día
                      <select
                        value={slot.weekday}
                        onChange={(e) => update(i, { weekday: Number(e.target.value) })}
                        className={`${CAMPO} text-lg font-normal`}
                      >
                        {WEEKDAY_NAMES.map((name, d) => (
                          <option key={name} value={d + 1}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-base font-semibold">
                      Desde
                      <input
                        type="time"
                        value={slot.start}
                        onChange={(e) => update(i, { start: e.target.value })}
                        className={`${CAMPO} text-lg font-normal tabular-nums`}
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-base font-semibold">
                      Hasta
                      <input
                        type="time"
                        value={slot.end}
                        onChange={(e) => update(i, { end: e.target.value })}
                        className={`${CAMPO} text-lg font-normal tabular-nums`}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => onChange(slots.filter((_, j) => j !== i))}
                      className={`${BOTON_SECUNDARIO} px-3 py-2 text-base`}
                    >
                      Quitar<span className="sr-only"> el tramo del {WEEKDAY_NAMES[slot.weekday - 1]?.toLowerCase()}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => onChange([...slots, nextSlot(slots)])} className={`${BOTON_SECUNDARIO} px-4 py-2 text-lg`}>
                Añadir tramo
              </button>
              <Boton type="button" inactive={saving} onClick={onSave} className={`${BOTON_PRIMARIO} px-5 py-2 text-lg`}>
                {saving ? "Guardando…" : "Guardar horario"}
              </Boton>
            </div>
          </>
        )}
        {feedback.kind === "error" && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-lg text-red-800 ring-1 ring-red-200 dark:bg-red-400/10 dark:text-red-200 dark:ring-red-400/30">
            {feedback.message}
          </p>
        )}
        <p role="status" className="text-lg text-emerald-800 dark:text-emerald-300">
          {feedback.kind === "saved" ? "Horario guardado." : ""}
        </p>
      </div>
    </section>
  );
}
