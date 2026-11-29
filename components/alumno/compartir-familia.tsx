"use client";

import { useRef, useState } from "react";
import { Qr } from "@/components/profesor/Qr";
import { BotonCerrar } from "@/components/ui/boton-cerrar";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, FOCO } from "@/components/ui/estilos";
import { useT } from "@/lib/i18n/cliente";

/**
 * «Família»: the student makes the personal link for their family, with a QR to scan from a phone.
 * Opening it signs the family in, tied to this student. Making a new one makes the old one stop
 * working (and signs out whoever came in with it), so it is never made by just opening this.
 */
export function CompartirFamilia() {
  const t = useT();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [enlace, setEnlace] = useState<string | null>(null);
  const [estado, setEstado] = useState<"nada" | "creando" | "error">("nada");
  const [copiado, setCopiado] = useState(false);

  async function crear() {
    setEstado("creando");
    setCopiado(false);
    try {
      const res = await fetch("/api/alumno/familia", { method: "POST" });
      if (!res.ok) throw new Error();
      const { path } = (await res.json()) as { path: string };
      setEnlace(`${window.location.origin}${path}`);
      setEstado("nada");
    } catch {
      setEstado("error");
    }
  }

  async function copiar() {
    if (!enlace) return;
    try {
      await navigator.clipboard.writeText(enlace);
      setCopiado(true);
    } catch {
      // Without clipboard access the link is still on screen to copy by hand.
    }
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialogo.current?.showModal()}
        className={`inline-flex shrink-0 items-center rounded-md px-2 py-1.5 text-sm text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 ${FOCO}`}
      >
        {t("alumno.familia.boton")}
      </button>
      <dialog
        ref={dialogo}
        aria-labelledby="familia-titulo"
        className="m-auto w-[min(30rem,calc(100%-2rem))] rounded-xl border border-zinc-300/70 bg-white p-0 text-zinc-900 shadow-2xl backdrop:bg-zinc-950/50"
      >
        <div className="flex items-start justify-between gap-3 border-b border-zinc-200 px-5 py-3">
          <h2 id="familia-titulo" className="text-lg font-bold">
            {t("alumno.familia.titulo")}
          </h2>
          <form method="dialog">
            <BotonCerrar etiqueta={t("alumno.cerrar")} className="-mr-2 -mt-1" />
          </form>
        </div>
        <div className="flex flex-col items-center gap-4 p-5 text-center">
          <p className="text-zinc-700">{t("alumno.familia.texto")}</p>
          {enlace ? (
            <>
              <Qr url={enlace} className="w-56" />
              <p className="w-full break-all rounded-md bg-zinc-100 px-3 py-2 font-(family-name:--font-codigo) text-sm">{enlace}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" onClick={() => void copiar()} className={`${BOTON_PRIMARIO} px-4 py-2`}>
                  {copiado ? t("alumno.familia.copiado") : t("alumno.familia.copiar")}
                </button>
                <button type="button" onClick={() => void crear()} disabled={estado === "creando"} className={`${BOTON_SECUNDARIO} px-4 py-2`}>
                  {t("alumno.familia.otro")}
                </button>
              </div>
              <p className="text-sm text-zinc-600">{t("alumno.familia.aviso")}</p>
            </>
          ) : (
            <button type="button" onClick={() => void crear()} disabled={estado === "creando"} className={`${BOTON_PRIMARIO} px-5 py-2.5`}>
              {estado === "creando" ? t("alumno.familia.creando") : t("alumno.familia.crear")}
            </button>
          )}
          <p role="status" className="text-sm text-red-700 empty:hidden">
            {estado === "error" ? t("alumno.familia.error") : ""}
          </p>
        </div>
      </dialog>
    </>
  );
}
