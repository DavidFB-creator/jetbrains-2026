"use client";

import { useEffect, useRef, useState } from "react";
import { BOTON_SECUNDARIO, FOCO } from "@/components/ui/estilos";
import { IconoCerrar } from "@/components/ui/iconos";
import { Kodee } from "@/components/ui/kodee";
import { Qr } from "./Qr";
import { useT } from "@/lib/i18n/cliente";

/**
 * Where the students open the app (#287): always the public address, in the text and in the QR,
 * not this computer's address on the local network. NEXT_PUBLIC_URL_ALUMNOS changes it at build time.
 */
export const URL_ALUMNOS = process.env.NEXT_PUBLIC_URL_ALUMNOS || "https://hackeps26.alvaropoblador.dev";

/** «Cómo entran los alumnos» (#117): a button in the panel header and the dialog it opens. */
export function ComoEntran() {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        // Compact and grey, like the rest of the header (#241).
        className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-base`}
      >
        {t("profesor.acceso.boton")}
      </button>
      {open && <AccessDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function AccessDialog({ onClose }: { onClose: () => void }) {
  const t = useT();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="acceso-titulo"
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="m-auto w-full max-w-4xl rounded-2xl bg-white p-0 text-zinc-950 shadow-2xl backdrop:bg-zinc-950/60"
    >
      {/* On a phone (#287): less padding and no Kodee, so the address and its QR fit on the screen. */}
      <div className="flex flex-col gap-6 p-5 sm:p-8">
        <header className="flex items-start justify-between gap-4">
          <span className="max-sm:hidden">
            <Kodee pose="sosteniendo" size="sm" />
          </span>
          <div className="flex-1">
            <h2 id="acceso-titulo" className="text-2xl font-bold tracking-tight sm:text-3xl">
              {t("profesor.acceso.boton")}
            </h2>
            <p className="mt-1 text-base text-zinc-700 sm:text-lg">
              {t("profesor.acceso.red")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label={t("profesor.comun.cerrar")}
            title={t("profesor.comun.cerrar")}
            className={`-mt-1 -mr-1 shrink-0 rounded-md p-2 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 ${FOCO}`}
          >
            <IconoCerrar className="size-6" />
          </button>
        </header>

        <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
          <Qr url={URL_ALUMNOS} />
          <div className="flex min-w-0 flex-col gap-2">
            <p className="text-lg text-zinc-700">{t("profesor.acceso.direccion")}</p>
            <p className="font-(family-name:--font-codigo) [font-variant-ligatures:none] text-3xl font-bold break-words sm:text-4xl xl:text-5xl">
              <ConCortes url={URL_ALUMNOS} />
            </p>
          </div>
        </div>
      </div>
    </dialog>
  );
}

/**
 * The address, with the lines allowed to break only after «//» and after each dot: never in the
 * middle of a word, which made it hard to copy from the projector («hackeps26.a / lvaropoblador.dev»).
 */
function ConCortes({ url }: { url: string }) {
  const trozos = url.split(/(?<=\/\/|\.)/);
  return trozos.map((trozo, i) => (
    <span key={i}>
      {i > 0 && <wbr />}
      {trozo}
    </span>
  ));
}
