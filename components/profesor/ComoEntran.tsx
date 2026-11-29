"use client";

import { useEffect, useRef, useState } from "react";
import { BOTON_SECUNDARIO } from "@/components/ui/estilos";
import { Kodee } from "@/components/ui/kodee";
import type { AccessUrl } from "@/lib/clase/acceso";
import { Qr } from "./Qr";
import { usePolling } from "./use-polling";
import { useT } from "@/lib/i18n/cliente";

/** The network rarely changes during a class: asking every 30 s is enough. */
const REFRESH_ACCESS_MS = 30_000;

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
  const status = usePolling<{ urls: AccessUrl[] }>("/api/clase/acceso", REFRESH_ACCESS_MS);
  // The address the teacher picked; by default the most likely one.
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const urls = status.kind === "ready" ? status.data.urls : [];
  const current = urls.find((u) => u.url === picked) ?? urls[0];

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
      <div className="flex flex-col gap-6 p-8">
        <header className="flex items-start justify-between gap-4">
          <Kodee pose="sosteniendo" size="sm" />
          <div className="flex-1">
            <h2 id="acceso-titulo" className="text-3xl font-bold tracking-tight">
              {t("profesor.acceso.boton")}
            </h2>
            <p className="mt-1 text-lg text-zinc-700">
              {t("profesor.acceso.red")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-base`}
          >
            {t("profesor.comun.cerrar")} <span className="text-zinc-500">(Esc)</span>
          </button>
        </header>

        {status.kind === "loading" ? (
          <p className="text-xl text-zinc-700" role="status">
            {status.failed ? t("profesor.comun.sinServidor") : t("profesor.acceso.buscando")}
          </p>
        ) : !current ? (
          <div className="rounded-xl border-2 border-dashed border-zinc-400 p-6">
            <p className="text-2xl font-bold">{t("profesor.acceso.sinRed")}</p>
            <p className="mt-2 text-lg text-zinc-700">
              {t("profesor.acceso.sinRedTexto")}
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
              <Qr url={current.url} />
              <div className="flex min-w-0 flex-col gap-2">
                <p className="text-lg text-zinc-700">{t("profesor.acceso.direccion")}</p>
                <p className="font-(family-name:--font-codigo) [font-variant-ligatures:none] text-3xl font-bold break-all sm:text-4xl xl:text-5xl">{current.url}</p>
              </div>
            </div>
            {urls.length > 1 && <OtherAddresses urls={urls} current={current} onPick={setPicked} />}
          </>
        )}
      </div>
    </dialog>
  );
}

function OtherAddresses({
  urls,
  current,
  onPick,
}: {
  urls: AccessUrl[];
  current: AccessUrl;
  onPick: (url: string) => void;
}) {
  const t = useT();
  return (
    <fieldset className="flex min-w-0 flex-col gap-2 border-t border-zinc-200 pt-4">
      <legend className="pt-4 text-lg font-semibold">
        {t("profesor.acceso.varias")}
      </legend>
      {urls.map((u) => (
        <label key={u.url} className="flex cursor-pointer flex-wrap items-center gap-x-3 text-lg">
          <input
            type="radio"
            name="direccion-alumnos"
            checked={u.url === current.url}
            onChange={() => onPick(u.url)}
            className="h-5 w-5 accent-sky-700"
          />
          <span className="min-w-0 font-(family-name:--font-codigo) [font-variant-ligatures:none] font-semibold break-all">{u.url}</span>
          <span className="text-zinc-700">
            · {u.name}
            {!u.likely && t("profesor.acceso.vpn")}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
