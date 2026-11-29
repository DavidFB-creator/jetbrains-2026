"use client";

import { useEffect, useRef, useState } from "react";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, FOCO } from "@/components/ui/estilos";
import { IconoDescargar } from "@/components/ui/iconos";
import type { StuckWithoutHelp } from "@/lib/clase/atascados";
import type { ClassMap } from "@/lib/clase/mapa";
import type { ClassSummaryWithPlan } from "@/lib/clase/resumen-servidor";
import { useT } from "@/lib/i18n/cliente";
import { piezas } from "@/lib/i18n/piezas";
import { Boton } from "./Boton";
import { buildClassCsv, csvFileName } from "./csv-clase";
import { useProjectorMode } from "./modo-proyector";
import { noteSession } from "./sesion";

type NameOf = (student: { id: string; name: string }) => string;

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  noteSession(res);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

/** Saves `text` as a file in this browser. Nothing is sent anywhere. */
function saveFile(text: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

/**
 * «Descargar CSV» (#149): the class as a spreadsheet, made in the browser from the
 * same data the panel reads. With projector mode on, it asks first whether the file
 * should carry the real names or the aliases: the school's sheet needs the real ones,
 * but the screen is being projected, so the teacher decides knowingly.
 */
export function DescargarCsv({ nameOf }: { nameOf: NameOf }) {
  const t = useT();
  const projector = useProjectorMode();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const mainRef = useRef<HTMLButtonElement>(null);
  const firstChoiceRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (asking) firstChoiceRef.current?.focus();
  }, [asking]);

  async function download(withAliases: boolean) {
    setAsking(false);
    setBusy(true);
    setMessage("");
    mainRef.current?.focus(); // the choices disappear: back to the button
    try {
      const [map, summary, stuck] = await Promise.all([
        getJson<ClassMap>("/api/clase/mapa"),
        getJson<ClassSummaryWithPlan>("/api/clase/resumen"),
        getJson<{ students: StuckWithoutHelp[] }>("/api/clase/atascados"),
      ]);
      const now = new Date();
      const csv = buildClassCsv({
        map,
        errors: new Map(summary.perStudent.map((s) => [s.id, s.error])),
        stuckWithoutHelp: new Set(stuck.students.map((s) => s.student.id)),
        nameOf: withAliases ? nameOf : (s) => s.name,
        now,
        t,
      });
      saveFile(csv, csvFileName(now));
      const n = map.students.length;
      setMessage(
        t("profesor.csv.descargado", {
          alumnos: t(n === 1 ? "profesor.csv.alumnoUno" : "profesor.csv.alumnos", { n }),
          alias: withAliases ? t("profesor.csv.conAliasNota") : "",
        }),
      );
    } catch {
      setMessage(t("profesor.csv.fallo"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex max-w-xl flex-col items-end gap-2 print:hidden">
      <div className="flex flex-wrap-reverse items-center justify-end gap-3">
        <Boton
          ref={mainRef}
          type="button"
          inactive={busy || asking}
          onClick={() => (projector ? setAsking(true) : void download(false))}
          className={`${BOTON_SECUNDARIO} px-4 py-2 text-lg aria-disabled:cursor-not-allowed aria-disabled:opacity-55`}
        >
          <IconoDescargar />
          {t("profesor.csv.boton")}
        </Boton>
        <p role="status" className="text-base text-zinc-700">
          {busy ? t("profesor.csv.preparando") : message}
        </p>
      </div>
      {asking && (
        <div
          role="group"
          aria-labelledby="csv-proyector"
          onKeyDown={(e) => {
            if (e.key !== "Escape") return;
            setAsking(false);
            mainRef.current?.focus();
          }}
          className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4"
        >
          <p id="csv-proyector" className="text-lg text-amber-950">
            {piezas(t("profesor.csv.aviso"), {
              reales: <strong>{t("profesor.csv.reales")}</strong>,
              alias: <strong>{t("profesor.csv.alias")}</strong>,
            })}
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              ref={firstChoiceRef}
              type="button"
              onClick={() => void download(false)}
              className={`${BOTON_PRIMARIO} px-4 py-2 text-lg`}
            >
              {t("profesor.csv.conReales")}
            </button>
            <button
              type="button"
              onClick={() => void download(true)}
              className={`${BOTON_SECUNDARIO} px-4 py-2 text-lg`}
            >
              {t("profesor.csv.conAlias")}
            </button>
            <button
              type="button"
              onClick={() => {
                setAsking(false);
                mainRef.current?.focus();
              }}
              className={`rounded text-lg font-medium text-zinc-800 underline underline-offset-4 ${FOCO}`}
            >
              {t("profesor.comun.cancelar")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
